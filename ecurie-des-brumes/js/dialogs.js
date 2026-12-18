/**
 * dialogs.js : visionneuse (image ou vidéo) et fenêtre « étude de cas », sur l'élément natif <dialog>.
 * Le navigateur apporte le piège du focus, la touche Échap et le retour du focus à l'élément d'origine.
 */
import { action } from './actions.js';
import { html, paragraphes, urlSure } from './html.js';
import { ilot } from './ilots.js';
import { reprendre, suspendre } from './smooth-scroll.js';

let galerie = [];

/** Réalisations dont l'étude de cas peut s'ouvrir : îlot de données de la page, ou nouveau contenu (formule Autonome). */
export function definirGalerie(items) {
    galerie = Array.isArray(items) ? items : [];
}

export function ouvrir(dialogue) {
    if (typeof dialogue.showModal === 'function') dialogue.showModal();
    else dialogue.setAttribute('open', '');
    suspendre();
}

export function fermer(dialogue) {
    if (!dialogue || !dialogue.hasAttribute('open')) return;
    if (typeof dialogue.close === 'function') dialogue.close();
    else {
        dialogue.removeAttribute('open');
        reprendre();
    }
}

/** Vrai pour une vidéo hébergée avec le site : un fichier, lu par le lecteur du navigateur (LOT-93). */
function estFichierVideo(url) {
    return /\.(mp4|webm|ogv|mov)(\?.*)?$/i.test(String(url));
}

/** Adresse d'intégration d'une vidéo YouTube, ou chaîne vide si l'adresse n'est pas reconnue. */
function adresseVideo(url) {
    const m = String(url).match(/(?:youtube\.com\/watch\?(?:.*&)?v=|youtu\.be\/|youtube\.com\/embed\/)([\w-]{6,})/);
    if (m) return `https://www.youtube.com/embed/${m[1]}?autoplay=1`;
    const v = String(url).match(/vimeo\.com\/(\d+)/);
    return v ? `https://player.vimeo.com/video/${v[1]}?autoplay=1` : '';
}

/** Description de la vignette qui ouvre la visionneuse (F-021) : data-alt du déclencheur, sinon le texte de remplacement de sa photo. */
function descriptionDe(declencheur) {
    return declencheur?.dataset.alt || declencheur?.querySelector('img[alt]')?.getAttribute('alt') || '';
}

function ouvrirVisionneuse(url, type, poster = '', description = '') {
    const dialogue = document.getElementById('lightbox');
    const contenu = document.getElementById('lightbox-content');
    if (!dialogue || !contenu) return;
    if (type === 'video' && estFichierVideo(url)) {
        // lecteur natif : commandes du navigateur, rien ne se charge avant le clic, aucun son automatique
        const source = urlSure(url, { autoriser: ['http:', 'https:'] });
        if (!source) return;
        const image = urlSure(poster, { autoriser: ['http:', 'https:'] });
        contenu.innerHTML = html`<video controls preload="none" playsinline${image ? html` poster="${image}"` : ''} src="${source}"></video>`;
    } else if (type === 'video') {
        const adresse = adresseVideo(url);
        if (!adresse) return;
        contenu.innerHTML = html`<iframe src="${adresse}" title="Lecteur vidéo" loading="lazy" allow="autoplay; encrypted-media; fullscreen" allowfullscreen></iframe>`;
    } else {
        const source = urlSure(url, { autoriser: ['http:', 'https:'] });
        if (!source) return;
        contenu.innerHTML = html`<img src="${source}" alt="${description || 'Réalisation agrandie'}">`;
    }
    ouvrir(dialogue);
}

function remplirEtude(item) {
    const cs = item.caseStudy || {};
    const badge = cs.badge || item.badge || '';
    const document_ = item.document || (item.documentUrl ? { url: item.documentUrl, label: item.documentLabel } : null);
    const images = (cs.images || cs.galleryImages || []).map(i => (typeof i === 'string' ? { src: i } : { src: i.src || i.url, alt: i.alt || i.caption || '' }));
    const poser = (id, valeur, affichage) => {
        const el = document.getElementById(id);
        if (!el) return;
        if (typeof valeur === 'string') el.textContent = valeur;
        else el.innerHTML = html`${valeur}`;
        el.hidden = affichage === false;
    };
    poser('modal-cs-title', item.title || '');
    document.getElementById('case-study-modal')?.setAttribute('aria-label', item.title ? `Étude de cas : ${item.title}` : 'Étude de cas');
    poser('modal-cs-badge', badge, Boolean(badge));
    poser('modal-cs-subtitle', cs.subtitle || '', Boolean(cs.subtitle));
    poser('modal-cs-specs', html`${(Array.isArray(cs.specs) ? cs.specs : []).map(s => html`<div class="modal-spec-item"><span class="modal-spec-label">${s.label}</span><span class="modal-spec-value">${s.value}</span></div>`)}`, (Array.isArray(cs.specs) ? cs.specs : []).length > 0);
    const texte = cs.fullDescription || item.description || '';
    poser('modal-cs-description', texte ? paragraphes(texte) : html``, Boolean(texte));
    poser('modal-cs-gallery', html`${images.map(i => html`<div class="modal-gallery-item"><img src="${urlSure(i.src)}" alt="${i.alt}" loading="lazy">${i.alt ? html`<p>${i.alt}</p>` : ''}</div>`)}`, images.length > 0);
    const liens = [
        document_ && document_.url ? html`<a href="${urlSure(document_.url)}" target="_blank" rel="noopener noreferrer" download="${document_.label || 'Document.pdf'}" class="btn-primary">${document_.label || 'Télécharger le livrable (PDF)'}</a>` : '',
        item.targetUrl ? html`<a href="${urlSure(item.targetUrl)}"${/^https?:\/\//i.test(item.targetUrl) ? html` target="_blank" rel="noopener"` : ''} class="btn-secondary">Voir le site en direct ↗</a>` : '',
    ].filter(Boolean);
    poser('modal-cs-actions', html`${liens}`, liens.length > 0);
}

function itemsDe(declencheur) {
    const ilotSection = declencheur?.closest('section')?.querySelector('script.donnees-galerie-section');
    if (ilotSection) {
        try {
            const donnees = JSON.parse(ilotSection.textContent);
            if (Array.isArray(donnees)) return donnees;
        } catch { /* repli sur la galerie principale */ }
    }
    return galerie;
}

function ouvrirEtude(identifiant, declencheur = null) {
    const dialogue = document.getElementById('case-study-modal');
    if (!dialogue) return;
    const item = itemsDe(declencheur).find(i => String(i.id) === String(identifiant))
        || galerie.find(i => String(i.id) === String(identifiant));
    if (!item) return;
    remplirEtude(item);
    ouvrir(dialogue);
}

export function initDialogs() {
    definirGalerie(ilot('donnees-galerie', []));

    document.querySelectorAll('dialog.lightbox, dialog.modal-overlay').forEach((dialogue) => {
        // Un clic sur le fond (le <dialog> lui-même) ferme ; un clic dans le contenu non
        dialogue.addEventListener('click', (e) => { if (e.target === dialogue) fermer(dialogue); });
        dialogue.addEventListener('close', () => {
            reprendre();
            if (dialogue.id === 'lightbox') document.getElementById('lightbox-content')?.replaceChildren();
        });
    });

    action('visionneuse', (el) => ouvrirVisionneuse(el.dataset.url, el.dataset.type, el.dataset.poster, descriptionDe(el)));
    action('etude', (el) => ouvrirEtude(el.dataset.id, el));
    action('lien-externe', (el) => {
        const brut = el.dataset.href || '';
        const adresse = urlSure(brut, { autoriser: ['http:', 'https:'] });
        if (!adresse) return;
        if (/^https?:\/\//i.test(brut)) window.open(adresse, '_blank', 'noopener');
        else location.assign(adresse);
    });
    action('fermer-dialogue', (el) => fermer(el.closest('dialog')));
}
