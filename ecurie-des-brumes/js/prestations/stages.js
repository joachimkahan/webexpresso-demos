/* Prestations, version « stages » (LOT-146) : construit les boutons de filtre à partir des valeurs distinctes des facettes (data-duree,
   data-niveau des rangées), plie les fiches, compte les résultats. Sans script : rien n'est filtré ni replié. Libellés lus dans les
   attributs data-* posés par le gabarit. Clavier : Tab entre les boutons, Entrée / Espace pour choisir, Échap referme la fiche. */
export function init(section) {
    const stages = [...section.querySelectorAll('[data-stage]')];
    const barre = section.querySelector('[data-filtres]');
    const vide = section.querySelector('[data-vide]');
    if (!stages.length || !barre) return;
    const reduit = matchMedia('(prefers-reduced-motion: reduce)').matches;
    const etat = {};
    const groupes = [];

    const ouvrir = (s, oui, anime) => {
        const f = s.querySelector('[data-fiche]');
        const b = s.querySelector('[data-plus]');
        if (!f || !b) return;
        f.hidden = !oui;
        b.setAttribute('aria-expanded', oui ? 'true' : 'false');
        f.classList.remove('ouvre');
        if (oui && anime && !reduit) { void f.offsetWidth; f.classList.add('ouvre'); }
    };

    const appliquer = (anime) => {
        let n = 0;
        stages.forEach((s) => {
            const ok = groupes.every((g) => etat[g.cle] === '' || s.dataset[g.cle] === etat[g.cle]);
            const etaitCache = s.hidden;
            s.hidden = !ok;
            s.classList.remove('entre');
            if (ok) { n++; if (anime && etaitCache && !reduit) { void s.offsetWidth; s.classList.add('entre'); } }
        });
        groupes.forEach((g) => g.boutons.forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.v === etat[g.cle]))));
        if (compte) compte.textContent = `${n} ${n > 1 ? barre.dataset.plusieurs : barre.dataset.un}`;
        if (vide) vide.hidden = n !== 0;
    };

    // une rangée de boutons par facette qui offre au moins deux valeurs distinctes
    [['duree', barre.dataset.legendeDuree], ['niveau', barre.dataset.legendeNiveau]].forEach(([cle, legende]) => {
        const valeurs = [...new Set(stages.map((s) => s.dataset[cle]).filter(Boolean))];
        if (valeurs.length < 2) return;
        etat[cle] = '';
        const champ = document.createElement('fieldset');
        champ.className = 'services-stages-groupe';
        const lg = document.createElement('legend');
        lg.textContent = legende || '';
        const liste = document.createElement('div');
        liste.className = 'services-stages-boutons';
        const boutons = ['', ...valeurs].map((v) => {
            const b = document.createElement('button');
            b.type = 'button';
            b.className = 'services-stages-fb';
            b.dataset.v = v;
            b.textContent = v || barre.dataset.tout;
            b.addEventListener('click', () => { etat[cle] = v; appliquer(true); });
            liste.append(b);
            return b;
        });
        champ.append(lg, liste);
        barre.append(champ);
        groupes.push({ cle, boutons });
    });

    // fiches repliées (script présent), ouverte par ?open=<id> ; Échap referme
    const ouvert = new URLSearchParams(location.search).get('open');
    stages.forEach((s) => {
        const b = s.querySelector('[data-plus]');
        if (!b) return;
        b.hidden = false;
        ouvrir(s, s.querySelector('[data-fiche]')?.id === `stages-fiche-${ouvert}`, false);
        b.addEventListener('click', () => ouvrir(s, s.querySelector('[data-fiche]').hidden, true));
        s.addEventListener('keydown', (e) => {
            if (e.key === 'Escape' && !s.querySelector('[data-fiche]').hidden) { ouvrir(s, false, false); b.focus(); }
        });
    });

    let compte = null;
    if (groupes.length) {
        compte = document.createElement('p');
        compte.className = 'services-stages-compte';
        compte.setAttribute('role', 'status');
        compte.setAttribute('aria-live', 'polite');
        barre.append(compte);
        barre.hidden = false;
        vide?.querySelector('[data-reinit]')?.addEventListener('click', () => {
            groupes.forEach((g) => { etat[g.cle] = ''; });
            appliquer(true);
        });
        appliquer(false);
    }
}
