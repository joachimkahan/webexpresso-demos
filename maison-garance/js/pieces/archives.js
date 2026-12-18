/* Documents, version archives (LOT-151) : une pièce à la fois. Les vignettes du rail sont un groupe de boutons (aria-current sur la pièce
   montrée, un seul arrêt de tabulation, flèches, Début, Fin) ; data-ton (rang modulo 3) posé sur la scène règle le ton de l'aplat.
   « Voir la pièce en grand » ouvre la visionneuse du site (#lightbox) : pièce entière, légende, précédente et suivante (boutons et flèches).
   Au clavier, le changement est immédiat (pas de fondu). Libellés lus dans data-* (ui). Sans ce module, toutes les pièces se lisent. */
import { ouvrir } from '../dialogs.js';
import { html, urlSure } from '../html.js';

export function init(section) {
    const racine = section.querySelector('.documents-archives');
    const pieces = [...section.querySelectorAll('.documents-archives-piece')];
    if (!racine || !pieces.length) return;
    const vignettes = [...section.querySelectorAll('.documents-archives-vignette')];
    const scene = section.querySelector('.documents-archives-scene');
    const liste = section.querySelector('.documents-archives-liste');
    const statut = section.querySelector('[data-statut]');
    const reduit = matchMedia('(prefers-reduced-motion: reduce)');
    const n = pieces.length;
    const sur = racine.dataset.sur || '/';
    let courante = -1;

    const texte = (p, c) => p.querySelector(c)?.textContent.trim() || '';

    function centrer(i) {
        const v = vignettes[i];
        if (!v || !liste) return;
        const li = v.parentElement;
        const comportement = reduit.matches ? 'auto' : 'smooth';
        if (getComputedStyle(liste).flexDirection === 'row') {
            if (liste.scrollWidth > liste.clientWidth + 1) liste.scrollTo({ left: li.offsetLeft - (liste.clientWidth - li.offsetWidth) / 2, behavior: comportement });
        } else if (liste.scrollHeight > liste.clientHeight + 1) {
            liste.scrollTo({ top: li.offsetTop - (liste.clientHeight - li.offsetHeight) / 2, behavior: comportement });
        }
    }

    function montrer(i, { clavier = false, annoncer = true } = {}) {
        i = Math.max(0, Math.min(n - 1, i));
        if (i === courante) return;
        courante = i;
        if (clavier) section.classList.add('est-instant');
        pieces.forEach((p, k) => {
            p.toggleAttribute('data-actif', k === i);
            p.inert = k !== i;
        });
        vignettes.forEach((v, k) => {
            if (k === i) v.setAttribute('aria-current', 'true');
            else v.removeAttribute('aria-current');
            v.tabIndex = k === i ? 0 : -1;
        });
        scene.dataset.ton = String(i % 3);
        centrer(i);
        if (clavier) {
            vignettes[i]?.focus({ preventScroll: true });
            requestAnimationFrame(() => requestAnimationFrame(() => section.classList.remove('est-instant')));
        }
        if (annoncer && statut) statut.textContent = `${i + 1} ${sur} ${n} : ${texte(pieces[i], '.documents-archives-nom')}`;
    }

    vignettes.forEach((v, k) => {
        v.addEventListener('click', () => montrer(k));
        v.addEventListener('keydown', (e) => {
            const cible = { ArrowDown: k + 1, ArrowRight: k + 1, ArrowUp: k - 1, ArrowLeft: k - 1, Home: 0, End: n - 1 }[e.key];
            if (cible === undefined) return;
            e.preventDefault();
            montrer(cible, { clavier: true });
        });
    });

    /* Visionneuse : #lightbox du site (piège du focus, Échap, retour du focus fournis par le navigateur) */
    const dialogue = document.getElementById('lightbox');
    const contenu = document.getElementById('lightbox-content');

    function remplir(i) {
        const p = pieces[i];
        const img = p.querySelector('.documents-archives-feuille img');
        const source = img && urlSure(img.getAttribute('src'), { autoriser: ['http:', 'https:'] });
        if (!source) return false;
        const nature = texte(p, '.documents-archives-nature');
        const legende = texte(p, '.documents-archives-texte');
        const chantier = p.querySelector('.documents-archives-chantier');
        const projet = chantier ? chantier.textContent.replace(racine.dataset.servi || '', '').trim() : '';
        const navigation = n > 1;
        contenu.innerHTML = html`<figure class="lightbox-piece documents-archives-v"><img src="${source}" alt="${img.getAttribute('alt') || ''}" width="${img.getAttribute('width') || ''}" height="${img.getAttribute('height') || ''}" data-role="document"><figcaption class="documents-archives-v-pied">${
            navigation ? html`<button type="button" class="documents-archives-v-nav" data-pas="-1">${racine.dataset.precedente || ''}</button>` : ''}<div class="documents-archives-v-legende"><p class="documents-archives-v-titre">${texte(p, '.documents-archives-nom')}</p>${
            nature ? html`<p class="documents-archives-v-nature">${nature}${navigation ? ` (${i + 1} ${sur} ${n})` : ''}</p>` : ''}${legende ? html`<p>${legende}</p>` : ''}${
            projet ? html`<p>${racine.dataset.servi || ''} ${projet}</p>` : ''}</div>${
            navigation ? html`<button type="button" class="documents-archives-v-nav" data-pas="1">${racine.dataset.suivante || ''}</button>` : ''}</figcaption></figure>`;
        contenu.querySelectorAll('[data-pas]').forEach((b) => b.addEventListener('click', () => aller(Number(b.dataset.pas), b.dataset.pas)));
        return true;
    }

    function aller(pas, retenir) {
        montrer((courante + pas + n) % n, { annoncer: false });
        remplir(courante);
        if (retenir) contenu.querySelector(`[data-pas="${retenir}"]`)?.focus();
    }

    function clavierVisionneuse(e) {
        if (!contenu.querySelector('.documents-archives-v')) return;
        if (e.key === 'ArrowLeft') { e.preventDefault(); aller(-1); }
        else if (e.key === 'ArrowRight') { e.preventDefault(); aller(1); }
    }

    section.querySelectorAll('.documents-archives-ouvrir').forEach((b) => {
        b.addEventListener('click', () => {
            if (!dialogue || !contenu || !remplir(Number(b.dataset.rang) || 0)) return;
            if (n > 1) dialogue.addEventListener('keydown', clavierVisionneuse);
            dialogue.addEventListener('close', () => {
                dialogue.removeEventListener('keydown', clavierVisionneuse);
                // la pièce feuilletée dans la visionneuse reste montrée : le focus revient à son bouton
                pieces[courante].querySelector('.documents-archives-ouvrir')?.focus({ preventScroll: true });
            }, { once: true });
            ouvrir(dialogue);
        });
    });

    section.classList.add('is-pret');
    montrer(0, { annoncer: false });
}
