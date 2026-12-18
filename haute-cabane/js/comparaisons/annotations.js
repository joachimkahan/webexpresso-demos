/* Avant / après « annotations » (LOT-150) : bascule Avant / Après (boutons aria-pressed), choix de la comparaison, repères posés par propriétés personnalisées,
   notes placées en colonne de part et d'autre de la photo (dès 960 px) et reliées aux repères par des traits SVG. Les libellés viennent des attributs data-* du gabarit. */
const PREFIXE = 'before-after-annotations';
const NS = 'http://www.w3.org/2000/svg';

export function init(section) {
  const carte = section.querySelector(`.${PREFIXE}-carte`);
  const commandes = section.querySelector(`.${PREFIXE}-commandes`);
  if (!carte || !commandes) return;
  const panneaux = [...section.querySelectorAll(`.${PREFIXE}-panneau`)];
  const onglets = [...section.querySelectorAll(`.${PREFIXE}-onglet`)];
  const boutons = [...section.querySelectorAll(`.${PREFIXE}-bascule button`)];
  const annonce = section.querySelector(`.${PREFIXE}-annonce`);
  const large = matchMedia('(min-width: 960px)');
  let etat = 'avant';
  let index = 0;

  section.querySelectorAll(`.${PREFIXE}-repere`).forEach((r) => {
    r.style.setProperty('--x', `${r.dataset.x}%`);
    r.style.setProperty('--y', `${r.dataset.y}%`);
  });
  panneaux.forEach((p) => {
    const svg = document.createElementNS(NS, 'svg');
    svg.setAttribute('class', `${PREFIXE}-lignes`);
    svg.setAttribute('aria-hidden', 'true');
    p.querySelector(`.${PREFIXE}-scene`).appendChild(svg);
  });

  function placer() {
    const p = panneaux[index];
    const scene = p.querySelector(`.${PREFIXE}-scene`);
    const svg = p.querySelector(`.${PREFIXE}-lignes`);
    svg.replaceChildren();
    scene.style.removeProperty('--hauteur');
    if (!large.matches) return;
    const liste = p.querySelector(`.${PREFIXE}-notes[data-etat="${etat}"]`);
    if (!liste) return;
    const sr = scene.getBoundingClientRect();
    const repères = [...p.querySelectorAll(`.${PREFIXE}-repere[data-etat="${etat}"]`)];
    const notes = [...liste.querySelectorAll(`.${PREFIXE}-note`)].map((li, i) => ({ li, i, cible: repères[i] }));
    let plusBas = 0;
    ['gauche', 'droite'].forEach((cote) => {
      let bas = -Infinity;
      notes.filter((n) => n.li.dataset.cote === cote).sort((a, b) => +a.li.dataset.y - +b.li.dataset.y).forEach((n) => {
        const m = n.cible.getBoundingClientRect();
        const h = n.li.offsetHeight;
        const haut = Math.max(m.top + m.height / 2 - sr.top - h / 2, bas + 8);
        n.li.style.setProperty('--ty', `${Math.max(0, haut)}px`);
        bas = Math.max(0, haut) + h;
      });
      plusBas = Math.max(plusBas, bas);
    });
    scene.style.setProperty('--hauteur', `${Math.ceil(plusBas)}px`);
    svg.setAttribute('viewBox', `0 0 ${sr.width} ${sr.height}`);
    notes.forEach((n) => {
      if (!n.cible) return;
      const r = n.li.getBoundingClientRect();
      const m = n.cible.getBoundingClientRect();
      const gauche = n.li.dataset.cote === 'gauche';
      const x1 = (gauche ? r.right + 8 : r.left - 8) - sr.left;
      const y1 = r.top + r.height / 2 - sr.top;
      const x2 = m.left + m.width / 2 - sr.left + (gauche ? -14 : 14);
      const y2 = m.top + m.height / 2 - sr.top;
      const path = document.createElementNS(NS, 'path');
      path.setAttribute('d', `M${x1.toFixed(1)} ${y1.toFixed(1)} Q${((x1 + x2) / 2).toFixed(1)} ${(y1 + (y2 - y1) * 0.1 - 18).toFixed(1)} ${x2.toFixed(1)} ${y2.toFixed(1)}`);
      svg.appendChild(path);
    });
  }

  function appliquer(annoncer) {
    carte.dataset.etat = etat;
    boutons.forEach((b) => b.setAttribute('aria-pressed', b.dataset.etat === etat ? 'true' : 'false'));
    onglets.forEach((o) => o.setAttribute('aria-pressed', +o.dataset.index === index ? 'true' : 'false'));
    panneaux.forEach((p, i) => {
      p.hidden = i !== index;
      p.querySelectorAll(`.${PREFIXE}-vue`).forEach((v) => v.setAttribute('aria-hidden', v.dataset.etat === etat ? 'false' : 'true'));
    });
    if (annoncer && annonce) {
      const n = panneaux[index].querySelectorAll(`.${PREFIXE}-notes[data-etat="${etat}"] li`).length;
      annonce.textContent = n ? (commandes.dataset.notes || '').replace('{n}', n) : '';
    }
    placer();
  }

  boutons.forEach((b) => b.addEventListener('click', () => { etat = b.dataset.etat; appliquer(true); }));
  onglets.forEach((o) => o.addEventListener('click', () => { index = +o.dataset.index; appliquer(true); }));
  let attente = 0;
  const replacer = () => { cancelAnimationFrame(attente); attente = requestAnimationFrame(placer); };
  addEventListener('resize', replacer, { passive: true });
  if (typeof ResizeObserver === 'function') new ResizeObserver(replacer).observe(carte);
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(replacer);

  section.querySelector(`.${PREFIXE}-carte`).classList.add('is-pret');
  commandes.hidden = false;
  appliquer(false);
}
