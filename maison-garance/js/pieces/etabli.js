/* Documents, version « établi » (LOT-151) : chaque pièce posée sur le plateau est un bouton qui l'ouvre dans la visionneuse du site
   (dialog#lightbox, dialogs.js : piège du focus, Échap, bouton Fermer). Dans la visionneuse : la pièce entière, son rang, sa nature,
   sa date, son titre, sa légende ; précédente et suivante (boutons et flèches du clavier) ; à la fermeture, le focus revient au bouton
   de la pièce montrée. Apparition des pièces une seule fois, dans l'ordre de lecture (rien en mouvement réduit ni avec l'axe
   mouvement « aucun »). Les libellés viennent des data-* posés par le gabarit ; seules des variables --… s'écrivent en style. */
import { ouvrir } from '../dialogs.js';
import { html, urlSure } from '../html.js';

const texte = (el, sel) => el.querySelector(sel)?.textContent.trim() || '';

export function init(section) {
  const racine = section.querySelector('[data-etabli]');
  if (!racine) return;
  const pieces = [...racine.querySelectorAll('.documents-etabli-pc')];
  if (!pieces.length) return;
  racine.classList.add('is-pret');
  apparaitre(racine, pieces);

  let courant = 0;
  let clavier = null;
  const dialogue = document.getElementById('lightbox');
  const contenu = document.getElementById('lightbox-content');
  if (!dialogue || !contenu) return;

  const fiche = (i) => {
    const li = pieces[i];
    const img = li.querySelector('img');
    return {
      src: img ? urlSure(img.currentSrc || img.getAttribute('src'), { autoriser: ['http:', 'https:'] }) : '',
      alt: img?.getAttribute('alt') || '', w: img?.getAttribute('width') || '', h: img?.getAttribute('height') || '',
      nature: texte(li, '.documents-etabli-nature'), date: texte(li, '.documents-etabli-date'),
      titre: texte(li, '.documents-etabli-nom'), mot: texte(li, '.documents-etabli-mot'),
    };
  };

  function montrer(i) {
    courant = (i + pieces.length) % pieces.length;
    const d = fiche(courant);
    const plusieurs = pieces.length > 1;
    contenu.innerHTML = html`<figure class="lightbox-piece documents-etabli-vue">${
      d.src ? html`<img src="${d.src}" alt="${d.alt}"${d.w ? html` width="${d.w}" height="${d.h}"` : ''} data-role="document">` : ''
    }<figcaption>${
      plusieurs ? html`<span class="documents-etabli-vue-compte" aria-live="polite">${courant + 1} ${racine.dataset.sur || '/'} ${pieces.length}</span>` : ''
    }${d.nature ? html`<span class="documents-etabli-nature">${d.nature}</span>` : ''}${
      d.date ? html`<span class="documents-etabli-date">${d.date}</span>` : ''
    }<span class="documents-etabli-vue-titre">${d.titre}</span>${d.mot ? html`<span>${d.mot}</span>` : ''}${
      plusieurs ? html`<span class="documents-etabli-vue-nav"><button type="button" data-pas="-1">${racine.dataset.precedente || ''}</button><button type="button" data-pas="1">${racine.dataset.suivante || ''}</button></span>` : ''
    }</figcaption></figure>`;
  }

  function aLaFermeture() {
    dialogue.removeEventListener('keydown', clavier);
    contenu.removeEventListener('click', pas);
    clavier = null;
    pieces[courant].querySelector('.documents-etabli-piece')?.focus({ preventScroll: true });
  }

  function pas(e) {
    const b = e.target.closest('[data-pas]');
    if (!b) return;
    montrer(courant + Number(b.dataset.pas));
    contenu.querySelector(`[data-pas="${b.dataset.pas}"]`)?.focus();
  }

  pieces.forEach((li, i) => {
    li.querySelector('.documents-etabli-piece')?.addEventListener('click', () => {
      montrer(i);
      if (!clavier) {
        clavier = (e) => {
          if (pieces.length < 2 || (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight')) return;
          e.preventDefault();
          montrer(courant + (e.key === 'ArrowRight' ? 1 : -1));
        };
        dialogue.addEventListener('keydown', clavier);
        contenu.addEventListener('click', pas);
        dialogue.addEventListener('close', aLaFermeture, { once: true });
      }
      ouvrir(dialogue);
    });
  });
}

/* Apparition : une seule fois, dans l'ordre de lecture (les pièces entrées ensemble se suivent de --stagger-step) */
function apparaitre(racine, pieces) {
  const reduit = matchMedia('(prefers-reduced-motion: reduce)').matches || document.documentElement.dataset.mouvement === 'aucun';
  if (reduit || !('IntersectionObserver' in window)) return;
  const pas = parseFloat(getComputedStyle(racine).getPropertyValue('--stagger-step')) || 70;
  let file = [];
  let attente = 0;
  const io = new IntersectionObserver((entrees) => {
    entrees.forEach((e) => { if (e.isIntersecting) { file.push(e.target); io.unobserve(e.target); } });
    if (!file.length || attente) return;
    attente = setTimeout(() => {
      file.sort((a, b) => pieces.indexOf(a) - pieces.indexOf(b)).forEach((li, i) => {
        li.style.setProperty('--e-delai', `${i * pas * 1.6}ms`);
        li.classList.add('is-vu');
      });
      file = [];
      attente = 0;
    }, 30);
  }, { threshold: 0.12, rootMargin: '0px 0px -6% 0px' });
  pieces.forEach((li) => io.observe(li));
  racine.classList.add('is-anime');
}
