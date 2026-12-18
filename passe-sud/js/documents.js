/**
 * documents.js : agrandissement des pièces de la planche d'atelier (section documents, LOT-92 ; M21-029), chargé à l'approche.
 * Une vignette (bouton data-action="piece") s'ouvre dans la visionneuse du site (dialog#lightbox, dialogs.js) avec son texte de
 * remplacement et sa légende. Si le navigateur connaît document.startViewTransition et que le mouvement n'est pas réduit, la pièce
 * grandit depuis sa vignette (transition de vue : le nom passe de la vignette à la pièce agrandie, posé par data-vt). La visionneuse
 * se ferme par Échap et par son bouton (dialog natif), et d'un glissé vers le bas (recette « drag to dismiss » du skill animate) :
 * au-delà de 120 px, ou d'un geste rapide, elle se ferme ; en deçà, la pièce revient à sa place. Seule --glisse s'écrit (EX-19).
 */
import { action } from './actions.js';
import { fermer, ouvrir } from './dialogs.js';
import { html, urlSure } from './html.js';

const SEUIL = 120; // px
const VITESSE = 0.6; // px par ms

function reduit() {
    return window.matchMedia('(prefers-reduced-motion: reduce)').matches || document.documentElement.dataset.mouvement === 'aucun';
}

function glisser(dialogue, piece) {
    let depart = null;
    piece.addEventListener('pointerdown', (e) => {
        if (!e.isPrimary || e.button !== 0) return;
        depart = { y: e.clientY, t: e.timeStamp, dy: 0 };
        piece.setPointerCapture(e.pointerId);
        piece.setAttribute('data-glisse', '');
    });
    piece.addEventListener('pointermove', (e) => {
        if (!depart) return;
        depart.dy = Math.max(0, e.clientY - depart.y);
        piece.style.setProperty('--glisse', `${depart.dy}px`);
    });
    const finir = (e) => {
        if (!depart) return;
        const { dy, t } = depart;
        depart = null;
        piece.removeAttribute('data-glisse');
        piece.style.removeProperty('--glisse');
        if (dy > SEUIL || dy / Math.max(1, e.timeStamp - t) > VITESSE) fermer(dialogue);
    };
    piece.addEventListener('pointerup', finir);
    piece.addEventListener('pointercancel', finir);
}

function agrandir(vignette) {
    const dialogue = document.getElementById('lightbox');
    const contenu = document.getElementById('lightbox-content');
    const source = urlSure(vignette.dataset.url, { autoriser: ['http:', 'https:'] });
    if (!dialogue || !contenu || !source) return;
    const remplir = () => {
        vignette.removeAttribute('data-vt');
        contenu.innerHTML = html`<figure class="lightbox-piece"><img src="${source}" alt="${vignette.dataset.alt || ''}">${
            vignette.dataset.legende ? html`<figcaption>${vignette.dataset.legende}</figcaption>` : ''}</figure>`;
        glisser(dialogue, contenu.querySelector('.lightbox-piece'));
        ouvrir(dialogue);
    };
    if (typeof document.startViewTransition === 'function' && !reduit()) {
        vignette.setAttribute('data-vt', '');
        document.startViewTransition(remplir);
    } else {
        remplir();
    }
}

export function initDocuments() {
    action('piece', agrandir);
}
