/**
 * liste-scene.js : une liste pilote l'état actif d'une cible voisine, et inversement (module partagé, D-42, LOT-91).
 * Une scène [data-scene] contient des déclencheurs [data-scene-declencheur="clé"] (boutons d'une liste) et des cibles
 * [data-scene-cible="clé"] (zone d'une carte, image, échantillon). Le focus, le survol à la souris ou le toucher d'un
 * élément pose data-actif sur lui et sur ses pareils de même clé, et le retire des autres ; quitter la scène l'efface.
 * Aucune présentation ici : le CSS lit data-actif. Réutilisé par la galerie (LOT-87) et la fiche d'atelier (LOT-92).
 */

const PORTEURS = '[data-scene-declencheur], [data-scene-cible]';

function cleDe(element) {
    return element.dataset.sceneDeclencheur || element.dataset.sceneCible || '';
}

function activer(scene, cle) {
    scene.querySelectorAll('[data-actif]').forEach((e) => e.removeAttribute('data-actif'));
    if (!cle) return;
    scene.querySelectorAll(PORTEURS).forEach((e) => {
        if (cleDe(e) === cle) e.setAttribute('data-actif', '');
    });
}

function porteur(evenement) {
    return evenement.target instanceof Element ? evenement.target.closest(PORTEURS) : null;
}

export function initScenes(racine = document) {
    racine.querySelectorAll('[data-scene]').forEach((scene) => {
        if (scene.dataset.lie) return;
        scene.dataset.lie = '1';
        const suivre = (evenement) => {
            const el = porteur(evenement);
            if (el) activer(scene, cleDe(el));
        };
        scene.addEventListener('focusin', suivre);
        scene.addEventListener('click', suivre); // toucher : pas de survol au doigt
        scene.addEventListener('pointerover', (evenement) => {
            if (evenement.pointerType === 'mouse') suivre(evenement);
        });
        scene.addEventListener('pointerleave', () => {
            if (!scene.contains(document.activeElement)) activer(scene, '');
        });
        scene.addEventListener('focusout', (evenement) => {
            if (!scene.contains(evenement.relatedTarget)) activer(scene, '');
        });
        // module chargé à l'approche de la scène (main.js) : un élément qui a déjà le focus est pris en compte tout de suite
        const deja = document.activeElement instanceof Element ? document.activeElement.closest(PORTEURS) : null;
        if (deja && scene.contains(deja)) activer(scene, cleDe(deja));
    });
}
