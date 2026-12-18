/* Matières, version « teintier » (LOT-151) : les pastilles (boutons aria-pressed : clic, flèches, Début, Fin) choisissent la teinte ;
   la photo, le nom et la fiche changent en fondu (classes is-on, articles inactifs inertes). Chaque teinte à plusieurs vues reçoit une
   colonne de vignettes (boutons aria-pressed) ; chaque teinte à plusieurs rubriques reçoit des onglets complets (tablist, flèches,
   Début, Fin), la rubrique choisie suit d'une teinte à l'autre. Libellés lus dans le HTML (data-* et titres des rubriques). Sans ce
   script, toutes les teintes restent lisibles à la suite. */
export function init(section) {
  const racine = section.querySelector('[data-teintier]');
  if (!racine) return;
  const teintes = [...racine.querySelectorAll('.materials-teintier-teinte')];
  const pastilles = [...racine.querySelectorAll('.materials-teintier-pastille')];
  const annonce = racine.querySelector('[data-annonce]');
  if (!teintes.length) return;
  let actif = 0;
  let vue = 0;
  let rubrique = 'fiche';

  const nouveau = (balise, classe, attributs = {}) => {
    const el = document.createElement(balise);
    el.className = classe;
    Object.entries(attributs).forEach(([k, v]) => el.setAttribute(k, v));
    return el;
  };
  const touche = (e, n, i) => ({ ArrowRight: (i + 1) % n, ArrowDown: (i + 1) % n, ArrowLeft: (i - 1 + n) % n, ArrowUp: (i - 1 + n) % n, Home: 0, End: n - 1 })[e.key];

  const etats = teintes.map((t) => {
    const nom = t.querySelector('.materials-teintier-nom')?.textContent.trim() || '';
    const liste = t.querySelector('.materials-teintier-vues');
    const items = liste ? [...liste.children] : [];
    const boutons = [];
    if (items.length > 1) {
      const groupe = nouveau('div', 'materials-teintier-vignettes', { role: 'group', 'aria-label': `${racine.dataset.vues || ''} : ${nom}` });
      items.forEach((li, j) => {
        const b = nouveau('button', 'materials-teintier-vue', { type: 'button', 'aria-pressed': 'false', 'aria-label': li.dataset.label || '' });
        const source = li.querySelector('img');
        const img = new Image(76, 95);
        img.alt = '';
        img.loading = 'lazy';
        img.src = source.src;
        b.appendChild(img);
        b.addEventListener('click', () => { vue = j; peindre(); });
        groupe.appendChild(b);
        boutons.push(b);
      });
      liste.before(groupe);
      racine.classList.add('a-vues');
    }
    const rubs = [...t.querySelectorAll('.materials-teintier-rubrique')];
    const onglets = [];
    if (rubs.length > 1) {
      const barre = nouveau('div', 'materials-teintier-onglets', { role: 'tablist', 'aria-label': racine.dataset.onglets || '' });
      rubs.forEach((r, p) => {
        const o = nouveau('button', 'materials-teintier-onglet', { type: 'button', role: 'tab', id: `${r.id}-onglet`, 'aria-controls': r.id });
        o.dataset.rubrique = r.dataset.rubrique;
        o.textContent = r.querySelector('.materials-teintier-rub')?.textContent.trim() || '';
        r.setAttribute('role', 'tabpanel');
        r.setAttribute('aria-labelledby', o.id);
        r.tabIndex = 0;
        o.addEventListener('click', () => { rubrique = o.dataset.rubrique; peindre(); });
        o.addEventListener('keydown', (e) => {
          const n = touche(e, rubs.length, p);
          if (n === undefined) return;
          e.preventDefault();
          rubrique = onglets[n].dataset.rubrique;
          peindre();
          onglets[n].focus();
        });
        barre.appendChild(o);
        onglets.push(o);
      });
      rubs[0].parentElement.before(barre);
      t.classList.add('a-onglets');
    }
    return { t, nom, items, boutons, rubs, onglets };
  });

  function peindre() {
    etats.forEach((e, k) => {
      const on = k === actif;
      e.t.classList.toggle('is-on', on);
      e.t.inert = !on;
      if (pastilles[k]) pastilles[k].setAttribute('aria-pressed', String(on));
      const v = Math.min(vue, Math.max(e.items.length - 1, 0));
      e.items.forEach((li, j) => li.classList.toggle('is-on', j === v));
      e.boutons.forEach((b, j) => b.setAttribute('aria-pressed', String(j === v)));
      if (!e.onglets.length) return;
      const r = e.rubs.some((x) => x.dataset.rubrique === rubrique) ? rubrique : e.rubs[0].dataset.rubrique;
      e.rubs.forEach((x) => { x.hidden = x.dataset.rubrique !== r; });
      e.onglets.forEach((o) => {
        const choisi = o.dataset.rubrique === r;
        o.setAttribute('aria-selected', String(choisi));
        o.tabIndex = choisi ? 0 : -1;
      });
    });
  }
  function choisir(k) {
    if (k === actif || !etats[k]) return;
    actif = k;
    peindre();
    if (annonce) annonce.textContent = etats[k].nom;
  }

  pastilles.forEach((b, k) => {
    /* le nom court n'a la place que d'une vingtaine de signes : au-delà, coupe au mot (le nom entier reste dans aria-label) */
    const court = b.querySelector('.materials-teintier-court');
    const texte = court?.textContent.trim() || '';
    if (texte.length > 22) court.textContent = `${texte.slice(0, 22).replace(/\s+\S*$/, '')}…`;
    b.addEventListener('click', () => choisir(k));
    b.addEventListener('keydown', (e) => {
      const n = touche(e, pastilles.length, k);
      if (n === undefined) return;
      e.preventDefault();
      pastilles[n].focus();
      choisir(n);
    });
  });

  racine.classList.add('is-pret');
  peindre();
}
