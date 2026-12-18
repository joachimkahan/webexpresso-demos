/* Pied de page, version footer-paysage (LOT-154) : (1) le texte du cachet remplit exactement la couronne (textLength, police réduite si le
   nom est long) ; (2) le cachet pivote de quelques degrés une seule fois quand le pied entre dans l'écran ; immobile en mouvement réduit.
   Sans JavaScript : le pied est complet, le cachet est à sa place finale. */
const CIRCONFERENCE = 2 * Math.PI * 74;

function ajuster(pied) {
  const texte = pied.querySelector('.cachet-couronne');
  const chemin = texte && texte.querySelector('textPath');
  if (!chemin) return;
  try {
    chemin.removeAttribute('textLength');
    texte.style.removeProperty('--cachet-taille');
    let taille = parseFloat(getComputedStyle(texte).fontSize) || 15.5;
    let long = chemin.getComputedTextLength();
    if (long > CIRCONFERENCE - 4) {
      taille = Math.max(8, taille * (CIRCONFERENCE - 4) / long);
      texte.style.setProperty('--cachet-taille', taille + 'px');
      long = chemin.getComputedTextLength();
    }
    chemin.setAttribute('textLength', String(Math.round(CIRCONFERENCE - 2)));
    chemin.setAttribute('lengthAdjust', 'spacing');
  } catch (e) { /* mesure impossible : le texte reste tel quel */ }
}

export function init(pied) {
  ajuster(pied);
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => ajuster(pied)).catch(() => {});
  if (matchMedia('(prefers-reduced-motion: reduce)').matches || document.documentElement.dataset.mouvement === 'aucun' || !('IntersectionObserver' in window)) return;
  pied.setAttribute('data-cachet', 'attente');
  const io = new IntersectionObserver((entrees) => {
    if (entrees.some((e) => e.isIntersecting)) {
      pied.setAttribute('data-cachet', 'pose');
      io.disconnect();
    }
  }, { threshold: 0.3 });
  io.observe(pied);
}
