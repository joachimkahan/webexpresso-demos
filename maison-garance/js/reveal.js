/**
 * reveal.js : apparitions au défilement, cascade et parallaxe.
 * Le CSS ne masque les éléments qu'avec la classe `js` sur <html> (posée dès le <head>) : sans script, rien n'est caché.
 * Seules les propriétés personnalisées --parallax et --stagger-index sont écrites ici : la présentation reste dans le CSS.
 */

const SELECTEUR = '.reveal, .reveal-stagger';
let observateur = null;
let mouvementReduit = false;

/** Index de cascade : rang de l'enfant dans un .reveal-stagger, ou rang posé par le gabarit (data-cascade). Pas d'attribut
 * style dans la page : la politique de sécurité (CSP, LOT-52) n'autorise aucun style en ligne. */
function cascade(racine) {
    racine.querySelectorAll('.reveal-stagger').forEach((conteneur) => {
        Array.from(conteneur.children).forEach((enfant, i) => enfant.style.setProperty('--stagger-index', i));
    });
    racine.querySelectorAll('[data-cascade]').forEach((el) => el.style.setProperty('--stagger-index', el.dataset.cascade));
}

/** À appeler aussi après tout contenu ajouté plus tard (C-161) : les éléments déjà vus sont ignorés. */
export function observer(racine = document) {
    cascade(racine);
    racine.querySelectorAll(SELECTEUR).forEach((element) => {
        if (element.classList.contains('visible')) return;
        if (mouvementReduit || !observateur) element.classList.add('visible');
        else observateur.observe(element);
    });
}

export function initReveal(reduit) {
    mouvementReduit = reduit;
    if (!reduit && 'IntersectionObserver' in window) {
        observateur = new IntersectionObserver((entrees, obs) => {
            entrees.forEach((entree) => {
                if (!entree.isIntersecting) return;
                entree.target.classList.add('visible');
                obs.unobserve(entree.target);
            });
        }, { threshold: 0.1, rootMargin: '0px 0px -40px 0px' });
    }
    observer(document);
    if (!reduit && !('ontouchstart' in window) && !(navigator.maxTouchPoints > 0)) initParallaxe();
}

function initParallaxe() {
    const elements = [...document.querySelectorAll('.parallax-element')];
    if (!elements.length) return;
    let attente = false;
    const calculer = () => {
        attente = false;
        // lectures d'abord, écritures ensuite : une seule mise en page forcée par image
        const decalages = elements.map((el) => {
            const vitesse = parseFloat(el.dataset.parallaxSpeed) || 0.05;
            const r = el.parentElement.getBoundingClientRect();
            const decalage = (r.top + r.height / 2 - window.innerHeight / 2) * vitesse;
            return Math.max(-50, Math.min(50, decalage));
        });
        elements.forEach((el, i) => el.style.setProperty('--parallax', `${decalages[i].toFixed(2)}px`));
    };
    window.addEventListener('scroll', () => {
        if (attente) return;
        attente = true;
        requestAnimationFrame(calculer);
    }, { passive: true });
    requestAnimationFrame(calculer); // à l'image suivante, jamais avant le premier affichage (D-543, comme nav.js)
}
