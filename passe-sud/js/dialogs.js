/**
 * dialogs.js : visionneuse (image ou vidéo) et fenêtre « étude de cas », sur l'élément natif <dialog>.
 * Le navigateur apporte le piège du focus, la touche Échap et le retour du focus à l'élément d'origine.
 */
import { action } from './actions.js';
import { html, paragraphes, urlSure } from './html.js';
import { ilot } from './ilots.js';
import { reprendre, suspendre } from './smooth-scroll.js';

let galerie = [];

const DUREE_OUVERTURE = 320; // ms
const DUREE_RETOUR = 220;

function reduit() {
    return window.matchMedia('(prefers-reduced-motion: reduce)').matches || document.documentElement.dataset.mouvement === 'aucun';
}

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

/** Photo de la page que le déclencheur agrandit : dans le bouton, ou à côté de lui quand le bouton couvre la photo. */
function photoDe(declencheur) {
    return declencheur?.querySelector('img') || declencheur?.parentElement?.querySelector('img') || null;
}

/** Trajet entre la photo de la page et la photo agrandie : même centre, même échelle, même recadrage. Seuls transform et clip-path
 * bougent. Rien si le mouvement est réduit ou si la photo d'origine n'est plus à l'écran (la fenêtre garde son simple fondu). */
function trajet(origine, agrandie, retour = false) {
    if (reduit() || !origine?.isConnected || !agrandie.animate) return null;
    const o = origine.getBoundingClientRect();
    const a = agrandie.getBoundingClientRect();
    if (!o.width || !a.width || o.bottom < 0 || o.top > innerHeight || o.right < 0 || o.left > innerWidth) return null;
    const echelle = Math.max(o.width / a.width, o.height / a.height);
    const x = o.left + o.width / 2 - (a.left + a.width / 2);
    const y = o.top + o.height / 2 - (a.top + a.height / 2);
    const bordX = Math.max(0, (a.width - o.width / echelle) / 2);
    const bordY = Math.max(0, (a.height - o.height / echelle) / 2);
    const petite = { transform: `translate(${x}px, ${y}px) scale(${echelle})`, clipPath: `inset(${bordY}px ${bordX}px)` };
    const grande = { transform: 'none', clipPath: 'inset(0px 0px)' };
    const courbe = getComputedStyle(document.documentElement).getPropertyValue('--ease-out').trim() || 'ease-out';
    return agrandie.animate(retour ? [grande, petite] : [petite, grande],
        { duration: retour ? DUREE_RETOUR : DUREE_OUVERTURE, easing: courbe, fill: retour ? 'forwards' : 'none' });
}

/** Photo agrandie : elle part de sa place dans la page et y revient à la fermeture. Le fichier déjà affiché sert d'abord, puis la pleine
 * définition le remplace. */
function agrandirPhoto(dialogue, contenu, source, description, origine) {
    contenu.innerHTML = html`<img data-agrandie alt="${description || 'Réalisation agrandie'}">`;
    const agrandie = contenu.firstElementChild;
    const largeur = Number(origine?.getAttribute('width')) || origine?.naturalWidth || 3;
    const hauteur = Number(origine?.getAttribute('height')) || origine?.naturalHeight || 2;
    const proportion = (l, h) => agrandie.style.setProperty('--ratio', String(l / h));
    proportion(largeur, hauteur);
    agrandie.src = (origine?.complete && origine.currentSrc) || source;
    const pleine = new Image();
    pleine.addEventListener('load', () => {
        if (pleine.naturalWidth && pleine.naturalHeight) proportion(pleine.naturalWidth, pleine.naturalHeight);
        agrandie.src = source;
    }, { once: true });
    pleine.src = source;
    ouvrir(dialogue);
    trajet(origine, agrandie);
    dialogue.addEventListener('close', () => {
        const retour = trajet(origine, agrandie, true);
        const vider = () => agrandie.remove();
        if (retour) retour.finished.then(vider, vider);
        else setTimeout(vider, reduit() ? 0 : DUREE_RETOUR);
    }, { once: true });
}

function ouvrirVisionneuse(url, type, poster = '', description = '', origine = null) {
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
        agrandirPhoto(dialogue, contenu, source, description, origine);
        return;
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
    poser('modal-cs-gallery', html`${images.map(i => html`<div class="modal-gallery-item"><button type="button" class="galerie-agrandir" data-action="visionneuse" data-type="image" data-url="${urlSure(i.src)}"${i.alt ? '' : html` aria-label="Agrandir la photo"`}><img src="${urlSure(i.src)}" alt="${i.alt}" loading="lazy"></button>${i.alt ? html`<p>${i.alt}</p>` : ''}</div>`)}`, images.length > 0);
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
        // (une photo agrandie, elle, se referme aussi d'un clic : elle retourne à sa place)
        dialogue.addEventListener('click', (e) => {
            if (e.target === dialogue || dialogue.querySelector('[data-agrandie]')?.parentElement.contains(e.target)) fermer(dialogue);
        });
        dialogue.addEventListener('close', () => {
            if (!document.querySelector('dialog[open]')) reprendre(); // photo agrandie depuis une étude de cas : la page reste figée dessous
            const contenu = dialogue.id === 'lightbox' ? document.getElementById('lightbox-content') : null;
            if (contenu && !contenu.querySelector('[data-agrandie]')) contenu.replaceChildren(); // la photo se retire après son retour
        });
    });

    action('visionneuse', (el) => ouvrirVisionneuse(el.dataset.url, el.dataset.type, el.dataset.poster, descriptionDe(el), photoDe(el)));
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
