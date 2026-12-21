/* Infos pratiques (LOT-182, versions visite et depliant) : cadrage du plan dessiné et placement de ses noms. Tout se compte en pixels
   d'écran ; vue.e dit combien d'unités du plan valent un pixel. Aucune phrase écrite ici. */
const MARGE = 64;   // pixels d'écran gardés autour du trajet et de la porte
const ESPACE = 5;   // pixels d'écran autour d'un nom

const points = (liste) => (liste || '').trim().split(/\s+/).map((p) => p.split(',').map(Number)).filter((p) => p.length === 2 && p.every(Number.isFinite));
const longueur = (pts) => pts.reduce((l, p, i) => (i ? l + Math.hypot(p[0] - pts[i - 1][0], p[1] - pts[i - 1][1]) : 0), 0);
export const caler = (centre, taille, total) => (taille >= total ? (total - taille) / 2 : Math.min(Math.max(centre - taille / 2, 0), total - taille));
export const bornes = (pts) => ({ x0: Math.min(...pts.map((p) => p[0])), x1: Math.max(...pts.map((p) => p[0])), y0: Math.min(...pts.map((p) => p[1])), y1: Math.max(...pts.map((p) => p[1])) });

/* Trajet montré : le plus court qui mérite un dessin (un repère à la porte même ne dit rien du chemin). */
export function choisirTrajet(svg, plan) {
  const seuil = Math.min(plan.l, plan.h) * 0.15;
  const trajets = [...svg.querySelectorAll('.plan-trajet')].map((n) => ({ n, pts: points(n.getAttribute('points')) })).filter((t) => t.pts.length > 1)
    .map((t) => ({ ...t, long: longueur(t.pts) })).sort((a, b) => a.long - b.long);
  const choisi = trajets.find((t) => t.long >= seuil) || trajets[trajets.length - 1];
  trajets.forEach((t) => t.n.toggleAttribute('data-montre', t === choisi));
  return choisi;
}

/* Vue au format l x h (pixels), centrée sur la zone, sans sortir du plan quand il est assez grand ; haut : pixels couverts par du texte. */
export function cadrer(plan, zone, l, h, haut = 0) {
  const zl = Math.max(zone.x1 - zone.x0, plan.l * 0.22), zh = Math.max(zone.y1 - zone.y0, plan.h * 0.22);
  const e = Math.min(Math.max(zl / Math.max(l - 2 * MARGE, 80), zh / Math.max(h - haut - 2 * MARGE, 80)), Math.max(plan.l / l, plan.h / h));
  const vl = l * e, vh = h * e, dh = haut * e;
  return { x: caler((zone.x0 + zone.x1) / 2, vl, plan.l), y: caler((zone.y0 + zone.y1) / 2, vh - dh, plan.h) - dh, l: vl, h: vh, e };
}

export const poserVue = (svg, x, y, l, h) => svg.setAttribute('viewBox', [x, y, l, h].map((n) => n.toFixed(1)).join(' '));

/* Noms : la porte, le départ du trajet, puis les autres repères, puis les noms de rues ; le premier emplacement libre et entier.
   options.pris : boîtes déjà occupées (unités du plan) ; options.porte : hauteur en pixels d'un repère planté sur la porte. */
export function ranger(svg, vue, depart, options = {}) {
  const { e } = vue, m = ESPACE * e, pris = [...(options.pris || [])], epingle = options.porte || 0;
  const boite = (t) => { const b = t.getBBox(); return { x: b.x - m, y: b.y - m, l: b.width + 2 * m, h: b.height + 2 * m }; };
  const dedans = (b) => b.x >= vue.x && b.y >= vue.y && b.x + b.l <= vue.x + vue.l && b.y + b.h <= vue.y + vue.h;
  const libre = (b) => pris.every((q) => b.x >= q.x + q.l || q.x >= b.x + b.l || b.y >= q.y + q.h || q.y >= b.y + b.h);
  const noms = [...svg.querySelectorAll('[data-nom]')];
  noms.forEach((t) => {
    const x = +t.dataset.x, y = +t.dataset.y;
    if (t.dataset.nom === 'atelier' && epingle) pris.push({ x: x - 16 * e, y: y - (epingle - 6) * e, l: 32 * e, h: (epingle - 4) * e });
    else pris.push({ x: x - 9 * e, y: y - 9 * e, l: 18 * e, h: 18 * e });
  });
  const rang = (t) => (t.dataset.nom === 'atelier' ? 0 : t.dataset.nom === depart ? 1 : 2);
  noms.sort((a, b) => rang(a) - rang(b)).forEach((t) => {
    const x = +t.dataset.x, y = +t.dataset.y, plante = t.dataset.nom === 'atelier' && epingle > 0;
    const essais = [['middle', 0, -(plante ? epingle : 20) * e, '0'], ['middle', 0, 20 * e, '0.75em'], ['start', 16 * e, 0, '0.35em'], ['end', -16 * e, 0, '0.35em']];
    if (plante) essais.splice(1, 0, ['start', 26 * e, -30 * e, '0.35em'], ['end', -26 * e, -30 * e, '0.35em']);
    // un repère caché par un bouton ou par l'adresse ne se nomme pas
    const couvert = t.dataset.nom !== 'atelier' && t.dataset.nom !== depart && (options.pris || []).some((q) => x + 9 * e > q.x && x - 9 * e < q.x + q.l && y + 9 * e > q.y && y - 9 * e < q.y + q.h);
    const place = !couvert && essais.some(([ancre, dx, dy, em]) => {
      t.setAttribute('text-anchor', ancre);
      t.setAttribute('x', x + dx);
      t.setAttribute('y', y + dy);
      t.setAttribute('dy', em);
      const b = boite(t);
      if (!dedans(b) || !libre(b)) return false;
      pris.push(b);
      return true;
    });
    t.toggleAttribute('data-cache', !place);
    // un point sans nom ne dit rien : il s'efface avec lui, sauf le départ du trajet
    const point = plante || t.dataset.nom === depart ? null : svg.querySelector(`.plan-repere[data-repere="${CSS.escape(t.dataset.nom)}"]`);
    if (point) point.toggleAttribute('data-cache', !place);
  });
  svg.querySelectorAll('.plan-nom').forEach((t) => {
    // les noms de rues sont inclinés : leur boîte à l'écran se compare après rotation
    t.removeAttribute('data-cache');
    const c = svg.getBoundingClientRect(), r = t.getBoundingClientRect(), k = e * (svg.clientWidth / (c.width || 1));
    const b = { x: vue.x + (r.left - c.left) * k, y: vue.y + (r.top - c.top) * k, l: r.width * k, h: r.height * k };
    const place = dedans(b) && libre(b);
    if (place) pris.push(b);
    t.toggleAttribute('data-cache', !place);
  });
}

/* Refait le cadrage quand la taille, les polices ou l'affichage différé de la section changent. */
export function suivre(section, elements, faire) {
  faire();
  if ('ResizeObserver' in window) {
    const ro = new ResizeObserver(faire);
    elements.forEach((x) => ro.observe(x));
  }
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(faire);
  section.addEventListener('contentvisibilityautostatechange', (ev) => { if (!ev.skipped) faire(); });
}
