/* Prestations, version fiche (LOT-146) : une seule fiche visible, choisie par les vignettes (tablist : flèches, Début, Fin) ;
   le prix s'ajuste aux pastilles d'options (base data-fiche-base + écarts data-fiche-delta, format français) ;
   Échap referme le tableau comparatif. Sans ce script, toutes les prestations restent lisibles à la suite. */
const NOMBRE = new Intl.NumberFormat('fr-FR');
const MONTANT = /\d[\d\s  ]*(?=[\s  ]*€)/;

export function init(section) {
  const scene = section.querySelector('[data-fiche-scene]');
  if (!scene) return;
  const fiches = [...scene.querySelectorAll('.fiche-prestation')];
  const liste = scene.querySelector('[data-fiche-vignettes]');

  fiches.forEach((f) => {
    const sortie = f.querySelector('.fiche-montant');
    const base = parseFloat(f.dataset.ficheBase);
    if (!sortie || Number.isNaN(base)) return;
    const texte = sortie.textContent;
    const calculer = () => {
      let total = base;
      f.querySelectorAll('input:checked').forEach((i) => { total += parseFloat(i.dataset.ficheDelta) || 0; });
      sortie.textContent = total === base ? texte : texte.replace(MONTANT, NOMBRE.format(total));
    };
    f.addEventListener('change', calculer);
    calculer();
    f.addEventListener('keydown', (e) => {
      const d = f.querySelector('details[open]');
      if (e.key === 'Escape' && d) { d.open = false; d.querySelector('summary').focus(); }
    });
  });

  const vignettes = [];
  const montrer = (i, focus) => {
    fiches.forEach((f, k) => {
      f.classList.toggle('is-on', k === i);
      if (vignettes[k]) { vignettes[k].setAttribute('aria-selected', String(k === i)); vignettes[k].tabIndex = k === i ? 0 : -1; }
    });
    if (focus) vignettes[i].focus();
  };
  if (liste && fiches.length > 1) {
    fiches.forEach((f, i) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'fiche-vignette';
      b.setAttribute('role', 'tab');
      b.setAttribute('aria-label', f.dataset.ficheTitre);
      b.setAttribute('aria-controls', f.id);
      const img = f.querySelector('.fiche-photo img');
      if (img) {
        const t = document.createElement('img');
        t.loading = 'lazy'; t.alt = ''; t.width = 200; t.height = 233; t.src = img.currentSrc || img.src;
        b.appendChild(t);
      } else {
        const n = document.createElement('span');
        n.className = 'fiche-vignette-nom';
        const titre = f.dataset.ficheTitre || '';
        // La vignette n'a la place que d'une trentaine de signes : au-delà, coupe au mot (le nom entier reste dans aria-label).
        n.textContent = titre.length > 32 ? titre.slice(0, 32).replace(/\s+\S*$/, '') + '…' : titre;
        b.appendChild(n);
      }
      b.addEventListener('click', () => montrer(i));
      b.addEventListener('keydown', (e) => {
        const pas = { ArrowDown: 1, ArrowRight: 1, ArrowUp: -1, ArrowLeft: -1 }[e.key];
        if (pas) { e.preventDefault(); montrer((i + pas + fiches.length) % fiches.length, true); }
        else if (e.key === 'Home') { e.preventDefault(); montrer(0, true); }
        else if (e.key === 'End') { e.preventDefault(); montrer(fiches.length - 1, true); }
      });
      liste.appendChild(b);
      vignettes.push(b);
      f.setAttribute('role', 'tabpanel');
      f.setAttribute('aria-label', f.dataset.ficheTitre);
    });
    montrer(0);
  } else {
    liste?.remove();
  }
  section.classList.add('fiche-prete');
}
