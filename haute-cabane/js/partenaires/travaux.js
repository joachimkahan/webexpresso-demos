/* Partenaires, version « travaux » (LOT-150) : filtres par category, pastilles numérotées des réalisations sur chaque case, lien
   partenaire / réalisation au survol (souris), au focus (clavier) et au toucher (un toucher épingle la case, un second la libère).
   Tout vient du HTML : cases [data-id][data-cat], réalisations [data-ev] et leurs partenaires [data-p] ; libellés en data-* de [data-travaux].
   Logos rendus monochromes (masque de la couleur du texte) sauf les images sans transparence (jpg), qui restent telles quelles. */
export function init(section) {
  const racine = section.querySelector('[data-travaux]');
  const grille = section.querySelector('[data-grille]');
  if (!racine || !grille) return;
  const cases = [...grille.querySelectorAll('.partners-travaux-cell')];
  const cartes = [...section.querySelectorAll('[data-ev]')];
  const col = section.querySelector('.partners-travaux-col');
  const defile = section.querySelector('[data-defile]');
  const etat = section.querySelector('[data-etat]');
  const reduit = matchMedia('(prefers-reduced-motion: reduce)');
  const large = matchMedia('(min-width: 768px)');
  let epingle = null;

  cases.forEach((c) => {
    const img = c.querySelector('.partners-travaux-logo img');
    if (!img || /\.jpe?g(\?|$)/i.test(img.getAttribute('src') || '')) return;
    const logo = img.parentElement;
    logo.style.setProperty('--logo-url', `url("${img.currentSrc || img.src}")`);
    logo.classList.add('is-mono');
  });

  /* filtres : une catégorie par bouton, dans l'ordre d'apparition */
  const categories = [...new Set(cases.map((c) => c.dataset.cat).filter(Boolean))];
  if (categories.length > 1) {
    const groupe = document.createElement('div');
    groupe.className = 'partners-travaux-filtres';
    groupe.setAttribute('role', 'group');
    groupe.setAttribute('aria-label', racine.dataset.filtre || '');
    [[ 'tous', racine.dataset.tous ], ...categories.map((k) => [k, k])].forEach(([cle, texte]) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'partners-travaux-filtre';
      b.dataset.f = cle;
      b.textContent = texte;
      b.setAttribute('aria-pressed', cle === 'tous' ? 'true' : 'false');
      b.addEventListener('click', () => {
        groupe.querySelectorAll('button').forEach((x) => x.setAttribute('aria-pressed', x === b ? 'true' : 'false'));
        cases.forEach((c) => c.setAttribute('data-on', cle === 'tous' || c.dataset.cat === cle ? '1' : '0'));
      });
      groupe.appendChild(b);
    });
    grille.before(groupe);
  }
  cases.forEach((c) => c.setAttribute('data-on', '1'));

  /* une case seule sur la dernière rangée occupe toute la rangée (nombre de colonnes lu sur la grille, qui s'adapte à sa place) */
  const rangee = () => {
    const colonnes = getComputedStyle(grille).gridTemplateColumns.split(' ').length;
    const items = [...grille.children];
    items.forEach((li, i) => li.toggleAttribute('data-seul', colonnes > 1 && i === items.length - 1 && i % colonnes === 0));
  };
  rangee();
  if (window.ResizeObserver) new ResizeObserver(rangee).observe(grille);
  if (!cartes.length) return;

  /* liens : id de partenaire -> réalisations (rang, identifiant, titre) */
  const liens = {};
  cartes.forEach((carte, i) => {
    const titre = carte.getAttribute('aria-label') || '';
    carte.querySelectorAll('[data-p]').forEach((li) => {
      (liens[li.dataset.p] = liens[li.dataset.p] || []).push({ n: i + 1, id: carte.dataset.ev, titre });
    });
  });
  cases.forEach((c) => {
    const l = liens[c.dataset.id] || [];
    if (l.length) {
      const pas = document.createElement('span');
      pas.className = 'partners-travaux-pas';
      pas.setAttribute('aria-hidden', 'true');
      l.forEach((e) => { const p = document.createElement('span'); p.className = 'partners-travaux-pa'; p.textContent = e.n; pas.appendChild(p); });
      c.appendChild(pas);
    }
    c.setAttribute('aria-pressed', 'false');
  });

  const noms = (id) => cartes.forEach((carte) => carte.querySelectorAll('[data-p]').forEach((li) => li.classList.toggle('is-moi', li.dataset.p === id)));
  function effacer() {
    cases.forEach((c) => c.classList.remove('is-actif', 'is-lie', 'is-dim'));
    cartes.forEach((c) => c.classList.remove('is-on'));
    col.classList.remove('is-choix');
    noms(null);
    etat.textContent = '';
  }
  function voirCarte(carte) {
    const r = carte.getBoundingClientRect();
    const comportement = reduit.matches ? 'auto' : 'smooth';
    if (large.matches) {
      const s = defile.getBoundingClientRect();
      if (r.top < s.top || r.bottom > s.bottom) defile.scrollTo({ top: carte.offsetTop - 24, behavior: comportement });
    } else if (r.top < 0 || r.bottom > innerHeight) carte.scrollIntoView({ block: 'nearest', behavior: comportement });
  }
  function montrerCase(id, toucher) {
    const l = liens[id] || [];
    const ids = l.map((e) => e.id);
    cases.forEach((c) => { c.classList.toggle('is-actif', c.dataset.id === id); c.classList.remove('is-lie', 'is-dim'); });
    cartes.forEach((c) => c.classList.toggle('is-on', ids.includes(c.dataset.ev)));
    col.classList.toggle('is-choix', l.length > 0);
    noms(id);
    const c = cases.find((x) => x.dataset.id === id);
    etat.textContent = `${c.getAttribute('aria-label')}.${l.length ? ` ${racine.dataset.realisations} : ${l.map((e) => e.titre).join(' ; ')}.` : ''}`;
    if (toucher && l.length) voirCarte(cartes.find((x) => x.dataset.ev === ids[0]));
  }
  function montrerCarte(carte) {
    const ids = [...carte.querySelectorAll('[data-p]')].map((li) => li.dataset.p);
    cases.forEach((c) => { const lie = ids.includes(c.dataset.id); c.classList.remove('is-actif'); c.classList.toggle('is-lie', lie); c.classList.toggle('is-dim', !lie); });
    cartes.forEach((c) => c.classList.toggle('is-on', c === carte));
    col.classList.add('is-choix');
    noms(null);
    etat.textContent = carte.getAttribute('aria-label');
  }
  const rendre = () => (epingle ? montrerCase(epingle) : effacer());

  cases.forEach((c) => {
    c.addEventListener('pointerenter', (e) => { if (e.pointerType === 'mouse') montrerCase(c.dataset.id); });
    c.addEventListener('pointerleave', (e) => { if (e.pointerType === 'mouse') rendre(); });
    c.addEventListener('focus', () => montrerCase(c.dataset.id));
    c.addEventListener('blur', rendre);
    c.addEventListener('click', () => {
      epingle = epingle === c.dataset.id ? null : c.dataset.id;
      cases.forEach((x) => x.setAttribute('aria-pressed', x === c && epingle ? 'true' : 'false'));
      epingle ? montrerCase(epingle, true) : effacer();
    });
  });
  cartes.forEach((carte) => {
    carte.addEventListener('pointerenter', (e) => { if (e.pointerType === 'mouse') montrerCarte(carte); });
    carte.addEventListener('pointerleave', (e) => { if (e.pointerType === 'mouse') rendre(); });
    carte.addEventListener('focus', () => montrerCarte(carte));
    carte.addEventListener('blur', rendre);
  });
}
