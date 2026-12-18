/**
 * rail.js : compteur « n / N » et boutons précédent / suivant d'un rail (variante rail de la galerie, LOT-87 ; M21-027, M21-028).
 * Le rail est un défilement natif à arrêts (primitive de rail du socle) : rien ne défile tout seul. Le compteur se met à jour à la fin du
 * défilement (scrollend, ou un court délai quand le navigateur ne le connaît pas) et s'annonce par sa zone aria-live ; chaque bouton
 * avance d'un élément et porte aria-disabled="true" à son extrémité (il garde son focus, comme le bouton d'envoi, LOT-96).
 * Le pas suit le mouvement réduit par la feuille (scroll-behavior de la primitive). Aucune présentation ici, aucun nom de classe : la
 * feuille d'un site qui ne sert pas le rail ne reçoit pas la primitive (build_site.primitives_servies lit aussi les modules).
 */

function lier(bloc) {
    const rail = bloc.querySelector('[data-rail-piste]');
    const compteur = bloc.querySelector('[data-rail-compteur]');
    const precedent = bloc.querySelector('[data-rail-precedent]');
    const suivant = bloc.querySelector('[data-rail-suivant]');
    if (!rail || !compteur || !precedent || !suivant) return;
    const elements = Array.from(rail.children);
    const total = elements.length;
    const pas = () => (total > 1 ? elements[1].offsetLeft - elements[0].offsetLeft : rail.clientWidth) || 1;
    const auBout = () => rail.scrollLeft >= rail.scrollWidth - rail.clientWidth - 2;

    const mettreAJour = () => {
        const rang = auBout() ? total : Math.min(total, Math.round(rail.scrollLeft / pas()) + 1);
        const texte = `${rang} / ${total}`;
        if (compteur.textContent !== texte) compteur.textContent = texte;
        precedent.setAttribute('aria-disabled', String(rail.scrollLeft <= 2));
        suivant.setAttribute('aria-disabled', String(auBout()));
    };

    const avancer = (sens) => (evenement) => {
        if (evenement.currentTarget.getAttribute('aria-disabled') === 'true') return;
        rail.scrollBy({ left: sens * pas() });
    };
    precedent.addEventListener('click', avancer(-1));
    suivant.addEventListener('click', avancer(1));

    if ('onscrollend' in window) {
        rail.addEventListener('scrollend', mettreAJour, { passive: true });
    } else {
        let minuterie = 0;
        rail.addEventListener('scroll', () => {
            clearTimeout(minuterie);
            minuterie = setTimeout(mettreAJour, 120);
        }, { passive: true });
    }
    window.addEventListener('resize', mettreAJour, { passive: true });
    mettreAJour();
}

export function initRails(racine = document) {
    racine.querySelectorAll('[data-rail]').forEach((bloc) => {
        if (bloc.dataset.lie) return;
        bloc.dataset.lie = '1';
        lier(bloc);
    });
}
