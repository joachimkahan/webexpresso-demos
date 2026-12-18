/**
 * smooth-scroll.js : défilement doux (Lenis) et défilement vers une ancre.
 * Lenis n'est chargé que si le visiteur n'a pas demandé de mouvement réduit (D-04 : option du mouvement « ample »), pour un
 * pointeur fin (main.js). Sa boucle d'images ne tourne que pendant un défilement : au repos, rien n'est recalculé (LOT-94).
 */

let lenis = null;
let enCours = false;

function boucle(temps) {
    lenis.raf(temps);
    if (lenis.isScrolling) requestAnimationFrame(boucle);
    else enCours = false;
}

function reveiller() {
    if (lenis && !enCours) {
        enCours = true;
        requestAnimationFrame(boucle);
    }
}

export async function initDefilementDoux() {
    try {
        await import('./vendor/lenis.min.js');
        const Lenis = globalThis.Lenis;
        if (!Lenis) return;
        lenis = new Lenis({
            duration: 1.15,
            easing: (t) => Math.min(1, 1.001 - Math.pow(2, -10 * t)),
            orientation: 'vertical',
            smoothWheel: true,
            wheelMultiplier: 0.9,
        });
        window.addEventListener('wheel', reveiller, { passive: true });
        reveiller();
    } catch {
        lenis = null; // le défilement natif reste en place
    }
}

export function defilerVers(element) {
    if (!element) return;
    document.documentElement.classList.add('rendu-complet'); // positions exactes avant le saut (layout.css, LOT-79)
    if (lenis) {
        lenis.scrollTo(element, { duration: 1.2, offset: -20 });
        reveiller();
    }
    else element.scrollIntoView({ behavior: 'smooth' });
    if (element.id && history.pushState) history.pushState(null, '', '#' + element.id);
}

/** Suspend le défilement doux pendant qu'une fenêtre est ouverte. */
export function suspendre() {
    lenis?.stop();
}

export function reprendre() {
    lenis?.start();
}
