/**
 * affiche.js : prestations en affiche (LOT-146, version « affiche »). Une prestation à la fois (flèches, flèches du clavier), compteur
 * de quantité dont le total (prix × quantité, au moins le plancher) s'écrit sur le bouton ; l'offre à l'année reste en place.
 * Sans ce script, toutes les prestations restent lisibles l'une sous l'autre : la feuille ne change la présentation qu'une fois
 * [data-pret] posé. Libellés lus dans les attributs data-* du gabarit ; nombres dans les data-* du compteur (aucun calcul au gabarit).
 */
const NBSP = ' ';
const format = new Intl.NumberFormat('fr-FR', { maximumFractionDigits: 2 });

export function init(section) {
    const scene = section.querySelector('[data-affiche]');
    if (!scene) return;
    const pages = [...scene.querySelectorAll('[data-p]')];
    const statut = section.querySelector('[data-statut]');
    let courant = 0;

    const euros = (v) => `${format.format(Math.round(v * 100) / 100)}${NBSP}€`;

    pages.forEach((p) => {
        const q = p.querySelector('[data-prix]');
        if (!q) return;
        const entree = q.querySelector('input');
        const total = p.querySelector('[data-total]');
        const pas = Number(q.dataset.pas) || 1;
        const min = Number(q.dataset.min);
        const max = Number(q.dataset.max);
        const borne = (v) => {
            if (!Number.isFinite(v)) v = Number(q.dataset.defaut) || min;
            return Math.min(max, Math.max(min, Math.round((v - min) / pas) * pas + min));
        };
        const maj = () => {
            const t = Math.max(Number(entree.value) * Number(q.dataset.prix), Number(q.dataset.plancher) || 0);
            if (total) total.textContent = euros(t);
        };
        q.querySelector('[data-moins]').addEventListener('click', () => { entree.value = borne(Number(entree.value) - pas); maj(); });
        q.querySelector('[data-plus]').addEventListener('click', () => { entree.value = borne(Number(entree.value) + pas); maj(); });
        entree.addEventListener('input', () => { if (entree.value !== '') maj(); });
        entree.addEventListener('change', () => { entree.value = borne(Number(entree.value)); maj(); });
        maj();
    });

    const aller = (n, bouton) => {
        courant = (n + pages.length) % pages.length;
        pages.forEach((p, k) => p.toggleAttribute('data-actif', k === courant));
        scene.dataset.bouge = '';
        const p = pages[courant];
        if (statut) statut.textContent = `${scene.dataset.prestation} ${courant + 1} ${scene.dataset.sur} ${pages.length} : ${p.getAttribute('aria-label')}`;
        const b = p.querySelector(bouton);
        if (b) b.focus({ preventScroll: true });
    };

    scene.dataset.pret = '';
    pages[0].setAttribute('data-actif', '');
    if (pages.length < 2) return;
    scene.querySelectorAll('[data-precedent]').forEach((b) => b.addEventListener('click', () => aller(courant - 1, '[data-precedent]')));
    scene.querySelectorAll('[data-suivant]').forEach((b) => b.addEventListener('click', () => aller(courant + 1, '[data-suivant]')));
    scene.addEventListener('keydown', (e) => {
        if (e.target.tagName === 'INPUT') return;
        if (e.key === 'ArrowLeft') { e.preventDefault(); aller(courant - 1, '[data-precedent]'); }
        else if (e.key === 'ArrowRight') { e.preventDefault(); aller(courant + 1, '[data-suivant]'); }
    });
}
