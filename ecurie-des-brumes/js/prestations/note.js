/* Prestations, version « note » (LOT-180) : les prestations cochées s'écrivent sur la note, avec leur total. Une prestation deductible
   (data-deductible) se déduit dès qu'une autre prestation chiffrée est cochée ; une prestation sans montant garde son prix écrit et ne
   compte pas dans le total. À chaque ligne ajoutée, le papier sort de la fente (transform seul). Le bouton recopie la note dans le
   message du formulaire de contact, sans jamais écraser ce que le visiteur a écrit. Libellés lus dans les data-* du gabarit. */
const NBSP = '\u00a0';
const format = new Intl.NumberFormat('fr-FR', { maximumFractionDigits: 2 });
const euros = (v) => `${format.format(v)}${NBSP}€`;
const net = (t) => t.replace(/\s/g, '');

export function init(section) {
    const bloc = section.querySelector('[data-note]');
    if (!bloc) return;
    const $ = (nom) => bloc.querySelector(`[data-note-${nom}]`);
    const cases = [...bloc.querySelectorAll('[data-note-case]')];
    const papier = $('papier');
    const lignes = $('lignes');
    const reduit = matchMedia('(prefers-reduced-motion: reduce)');
    let recopie = '';

    // Rien de coché d'avance par le contenu : la prestation mise en avant ou la première ouvre la note, pour qu'on la voie s'écrire
    const etat = () => {
        const choix = cases.filter((c) => c.checked);
        const chiffrees = choix.filter((c) => c.dataset.montant);
        const deduites = chiffrees.filter((c) => 'deductible' in c.dataset);
        const deduire = chiffrees.length > deduites.length ? deduites : [];
        const montant = (l) => l.reduce((t, c) => t + Number(c.dataset.montant), 0);
        const comptees = chiffrees.filter((c) => !deduire.includes(c));
        return {
            choix, deduire, chiffrees, total: montant(comptees),
            // prix de départ : au moins un prix compté n'est pas exactement son montant (« à partir de N € »)
            depart: comptees.some((c) => net(c.dataset.prix) !== net(euros(Number(c.dataset.montant)))),
            plus: chiffrees.length < choix.length,
        };
    };
    const texteTotal = (e) => (e.chiffrees.length ? `${e.depart ? `${bloc.dataset.depart} ` : ''}${euros(e.total)}` : bloc.dataset.devis);
    const prixDe = (c) => [c.dataset.montant ? euros(Number(c.dataset.montant)) : c.dataset.prix || bloc.dataset.devis,
        !c.dataset.montant && c.dataset.unite].filter(Boolean).join(' ');

    const ligne = (cle, nom, prix) => {
        const li = document.createElement('li');
        li.dataset.cle = cle;
        const a = document.createElement('span');
        const b = document.createElement('span');
        a.textContent = nom;
        b.textContent = prix;
        li.append(a, b);
        return li;
    };

    function ecrire(anime) {
        const e = etat();
        const avant = papier.offsetHeight;
        lignes.replaceChildren(
            ...e.choix.map((c) => ligne(cases.indexOf(c), c.dataset.nom, prixDe(c))),
            ...e.deduire.map((c) => ligne(`d${cases.indexOf(c)}`, `${bloc.dataset.deduit} ${c.dataset.nom.replace(/^\p{Lu}(?=\p{Ll})/u, (l) => l.toLowerCase())}`, `−${NBSP}${euros(Number(c.dataset.montant))}`)),
        );
        const rien = !e.choix.length;
        $('vide').hidden = !rien;
        lignes.hidden = rien;
        lignes.dataset.nb = String(e.choix.length);
        $('total').hidden = rien;
        $('plus').hidden = !(e.plus && e.chiffrees.length);
        $('action').hidden = rien;
        $('rappel').hidden = rien;
        if (!rien) {
            $('prefixe').textContent = e.depart ? bloc.dataset.depart : $('prefixe').dataset.fixe;
            $('montant').textContent = e.chiffrees.length ? euros(e.total) : bloc.dataset.devis;
            $('rappel-total').textContent = texteTotal(e);
        }
        if (!anime) return;
        $('statut').textContent = rien ? $('vide').textContent : `${$('prefixe').dataset.fixe} : ${texteTotal(e)}`;
        const sortie = papier.offsetHeight - avant;
        if (sortie > 0 && !reduit.matches && papier.animate) {
            papier.animate([{ transform: `translateY(${-sortie}px)` }, { transform: 'none' }], { duration: 320, easing: 'cubic-bezier(0.23, 1, 0.32, 1)' });
        }
    }

    function recopier() {
        const e = etat();
        if (!e.choix.length) return;
        const texte = [bloc.dataset.message, ...e.choix.map((c) => `- ${c.dataset.nom} (${[c.dataset.prix || bloc.dataset.devis, c.dataset.unite].filter(Boolean).join(' ')})`),
            `${bloc.dataset.messageTotal} ${texteTotal(e)}`].join('\n');
        document.querySelectorAll('textarea[name="message"]').forEach((t) => {
            if (t.value.trim() && t.value !== recopie) return;
            t.value = texte;
            t.dispatchEvent(new Event('input', { bubbles: true }));
        });
        recopie = texte;
    }

    $('prefixe').dataset.fixe = $('prefixe').textContent;
    // « à partir de » en petit au-dessus du chiffre : seulement quand le prix écrit finit par le montant
    bloc.querySelectorAll('[data-note-prix]').forEach((p, i) => {
        const c = cases.filter((x) => x.dataset.prix)[i];
        const m = c?.dataset.montant && p.textContent.trim().match(/^(\D+?)\s*(\d[\d\s.,]*€)$/);
        if (!m) return;
        const petit = document.createElement('small');
        petit.textContent = `${m[1]} `;
        p.replaceChildren(petit, m[2]);
    });
    if (!cases.some((c) => c.checked)) cases[0].checked = true;
    cases.forEach((c) => c.addEventListener('change', () => ecrire(true)));
    $('demande').addEventListener('click', recopier);
    // au téléphone, le rappel du total s'efface dès que la note est à l'écran
    if ('IntersectionObserver' in window) {
        new IntersectionObserver(([v]) => $('rappel').classList.toggle('est-lue', v.isIntersecting || v.boundingClientRect.top < 0), { rootMargin: '0px 0px -160px' }).observe(papier);
    }
    section.classList.add('is-pret');
    ecrire(false);
}
