/* Pied de page, version footer-acces (le plan d'accès, LOT-154) : chaque repère de la liste éclaire le sien sur le plan (survol, focus, toucher :
   un appui le retient, un second le relâche) ; le plan se découvre une seule fois à son entrée dans l'écran (clip-path, classes posées ici ;
   sans script ou en mouvement réduit, il reste visible et immobile). Aucun libellé écrit ici. */
export function init(pied) {
    const plan = pied.querySelector('[data-plan]');
    if (!plan) return;
    const svg = plan.querySelector('.acces-svg');
    const reperes = Array.from(plan.querySelectorAll('.acces-repere'));
    const lies = (cle) => plan.querySelectorAll(`[data-repere="${cle}"]`);
    let retenu = null;

    const montrer = (cle) => {
        plan.querySelectorAll('.est-actif').forEach((e) => e.classList.remove('est-actif'));
        if (cle) lies(cle).forEach((e) => e.classList.add('est-actif'));
    };
    reperes.forEach((b) => {
        const cle = b.getAttribute('data-repere');
        b.addEventListener('pointerenter', () => montrer(cle));
        b.addEventListener('pointerleave', () => montrer(retenu));
        b.addEventListener('focus', () => montrer(cle));
        b.addEventListener('blur', () => montrer(retenu));
        b.addEventListener('click', () => {
            retenu = retenu === cle ? null : cle;
            reperes.forEach((r) => r.setAttribute('aria-pressed', String(r.getAttribute('data-repere') === retenu)));
            montrer(retenu || cle);
        });
    });

    const reduit = window.matchMedia('(prefers-reduced-motion: reduce)').matches || document.documentElement.dataset.mouvement === 'aucun';
    if (reduit || !svg || !('IntersectionObserver' in window)) return;
    pied.classList.add('acces-pret');
    const io = new IntersectionObserver((entrees) => {
        if (!entrees.some((e) => e.isIntersecting)) return;
        io.disconnect();
        requestAnimationFrame(() => svg.classList.add('est-decouvert'));
    }, { threshold: 0.15 });
    io.observe(plan);  // le cadre du plan, jamais le dessin rogné par clip-path (Chrome le compterait comme invisible)
}
