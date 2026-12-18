/**
 * nav.js : barre de navigation (fond au défilement, menu mobile, ancres).
 */
import { defilerVers } from './smooth-scroll.js';

export function initNav() {
    const barre = document.getElementById('navbar');
    const hamburger = document.getElementById('hamburger');
    const liens = document.querySelector('.nav-links');

    const majFond = () => barre?.classList.toggle('scrolled', window.scrollY > 60);
    window.addEventListener('scroll', majFond, { passive: true });
    // premier réglage à l'image suivante (D-543) : lire scrollY au démarrage forçait la mise en page de toute la page avant le premier
    // affichage quand le module passait avant lui (0,4 à 0,7 s au téléphone lent, LCP de test_25 2,8 s au lieu de 2,1)
    requestAnimationFrame(majFond);

    // Bas de la barre fixe, exposé en --nav-bas : tout bloc qui reste collé en haut de l'écran (position: sticky) s'y cale, sous la barre,
    // au lieu de passer dessous. À utiliser pour tout contrôle (flèches, onglets, filtres) qui doit rester atteignable au défilement.
    const majBas = () => {
        if (!barre) return;
        const bas = barre.querySelector('.navbar-inner') || barre;
        document.documentElement.style.setProperty('--nav-bas', `${Math.ceil(bas.getBoundingClientRect().bottom)}px`);
    };
    majBas();
    window.addEventListener('resize', majBas, { passive: true });
    if (barre && 'ResizeObserver' in window) new ResizeObserver(majBas).observe(barre);
    barre?.addEventListener('transitionend', majBas);

    // Le menu replié est masqué par visibility (voir navbar.css) : hors parcours clavier et hors lecteur d'écran
    const libelle = hamburger?.querySelector('.hamburger-libelle');
    const regler = (ouvert) => {
        liens?.classList.toggle('active', ouvert);
        hamburger?.classList.toggle('open', ouvert);
        hamburger?.setAttribute('aria-expanded', ouvert ? 'true' : 'false');
        // mot « Menu » (LOT-139) : il devient « Fermer » quand le panneau est ouvert (LOT-141) ; le nom du bouton pour les lecteurs
        // d'écran ne change pas, aria-expanded dit l'état
        if (libelle?.dataset.fermer) libelle.textContent = ouvert ? libelle.dataset.fermer : libelle.dataset.ouvrir;
    };
    // Panneau ouvert au téléphone (LOT-141) : Tab tourne entre ses liens et le bouton, sans partir vers la page cachée derrière ; les
    // liens précèdent le bouton dans la page, d'où la boucle écrite ici
    document.addEventListener('keydown', (e) => {
        if (e.key !== 'Tab' || !liens?.classList.contains('active') || !hamburger) return;
        const cibles = [...liens.querySelectorAll('a[href]')];
        if (!cibles.length) return;
        const premier = cibles[0];
        const dernier = cibles[cibles.length - 1];
        const ici = document.activeElement;
        let suivant = null;
        if (!e.shiftKey && (ici === hamburger || !liens.contains(ici))) suivant = premier;
        else if (!e.shiftKey && ici === dernier) suivant = hamburger;
        else if (e.shiftKey && (ici === premier || !liens.contains(ici) && ici !== hamburger)) suivant = hamburger;
        else if (e.shiftKey && ici === hamburger) suivant = dernier;
        if (suivant) {
            e.preventDefault();
            suivant.focus();
        }
    });
    hamburger?.addEventListener('click', () => regler(!liens?.classList.contains('active')));
    document.addEventListener('keydown', (e) => {
        if (e.key !== 'Escape' || !liens?.classList.contains('active')) return;
        regler(false);
        hamburger?.focus();
    });

    document.querySelectorAll('.nav-links a[href^="#"], a.logo[href^="#"]').forEach((lien) => {
        lien.addEventListener('click', (evenement) => {
            const cible = document.getElementById(lien.getAttribute('href').slice(1));
            if (!cible) return;
            evenement.preventDefault();
            regler(false);
            defilerVers(cible);
        });
    });
}
