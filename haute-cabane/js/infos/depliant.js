/* Infos pratiques, version « depliant » (LOT-182, maquette 13) : la carte de papier s'ouvre et se replie d'un bouton (Échap la replie),
   la ligne du jour est marquée et le plan cadré (plan-cadre.js). Trois panneaux côte à côte montrent une seule bande du plan ; au
   téléphone, le volet du bas porte le plan. Fermée, la couverture montre les abords de la porte ; si la porte est dans le premier tiers
   de la bande, la couverture est ce tiers même et le dessin se prolonge à l'ouverture. Sans communes à montrer à côté, la carte est
   ouverte au départ. Sans ce script, elle est ouverte et tout se lit. Aucune phrase écrite ici : les textes viennent du gabarit. */
import { marquerJour } from './jour.js';
import { bornes, cadrer, caler, choisirTrajet, poserVue, ranger, suivre } from './plan-cadre.js';

const PORTE = 58;   // hauteur du repère planté sur la porte, en pixels d'écran
const BORD = 28;    // pixels d'écran gardés entre le trajet et le bord de la carte ouverte

function brancherPli(pli) {
  const bouton = pli.querySelector('[data-depliant-bouton]'), volets = pli.querySelector('[data-depliant-volets]');
  const texte = bouton.querySelector('[data-depliant-texte]');
  const ouvert = () => bouton.getAttribute('aria-expanded') === 'true';
  const poser = (o) => {
    pli.toggleAttribute('data-plie', !o);
    bouton.setAttribute('aria-expanded', String(o));
    texte.textContent = o ? bouton.dataset.replier : bouton.dataset.ouvrir;
    volets.toggleAttribute('inert', !o);
  };
  // premier état posé sans mouvement
  pli.setAttribute('data-fige', '');
  poser(!pli.hasAttribute('data-communes'));
  bouton.hidden = false;
  requestAnimationFrame(() => requestAnimationFrame(() => pli.removeAttribute('data-fige')));
  bouton.addEventListener('click', () => poser(!ouvert()));
  pli.addEventListener('keydown', (ev) => {
    if (ev.key !== 'Escape' || !ouvert()) return;
    const dedans = volets.contains(document.activeElement);
    poser(false);
    if (dedans) bouton.focus();
  });
}

function brancherPlan(section, pli) {
  const q = (nom) => pli.querySelector(`[data-depliant-${nom}]`);
  const face = q('face'), volets = q('volets'), rabat = q('rabat'), couverture = q('couverture'), source = q('source');
  const entete = q('entete'), pied = q('pied'), barre = q('barre');
  const plan = { l: +source.dataset.largeur || 1000, h: +source.dataset.hauteur || 700 };
  const porte = source.querySelector('[data-nom="atelier"]');
  const p = [+porte.dataset.x, +porte.dataset.y];
  const trajet = choisirTrajet(source, plan), depart = trajet && trajet.n.dataset.trajet;
  const zone = bornes([p, ...(trajet ? trajet.pts : [])]);
  // place prise à l'écran par un élément posé sur le plan, en unités du plan
  const reserve = (vue, x, y, l, h) => ({ x: vue.x + x * vue.e, y: vue.y + y * vue.e, l: l * vue.e, h: h * vue.e });
  suivre(section, [face, volets], () => {
    const l = face.offsetWidth, h = face.offsetHeight, l2 = volets.offsetWidth, h2 = volets.offsetHeight;
    if (l < 120 || h < 120 || l2 < 120 || h2 < 120) return;
    const large = getComputedStyle(rabat).display !== 'none';
    const fin = barre && barre.lastElementChild;
    const outils = barre ? { x: barre.offsetLeft, y: barre.offsetTop, l: fin.offsetLeft + fin.offsetWidth, h: barre.offsetHeight } : { x: 0, y: 0, l: 0, h: 0 };
    const surFace = (vue) => [reserve(vue, 0, 0, l, entete.offsetHeight - 24), reserve(vue, pied.offsetLeft, pied.offsetTop, pied.offsetWidth, pied.offsetHeight)];
    let vue, pris;
    if (large) {
      // la bande remplit la carte ; si la porte et le départ n'y tiennent pas, elle prend du recul
      const e = Math.max(Math.min(plan.l / (3 * l), plan.h / h), (zone.x1 - zone.x0) / (3 * l - 2 * BORD), (zone.y1 - zone.y0) / Math.max(h - PORTE - 2 * BORD, 120)), pas = l * e;
      vue = { x: caler((zone.x0 + zone.x1) / 2, 3 * pas, plan.l), y: caler((zone.y0 - PORTE * e + zone.y1) / 2, h * e, plan.h), l: 3 * pas, h: h * e, e };
      poserVue(volets.querySelector('svg'), vue.x + pas, vue.y, pas, vue.h);
      poserVue(rabat.querySelector('svg'), vue.x + 2 * pas, vue.y, pas, vue.h);
      pris = [...surFace(vue), reserve(vue, l + outils.x, outils.y, outils.l, outils.h)];
    } else {
      vue = cadrer(plan, zone, l2, h2, outils.y + outils.h);
      poserVue(volets.querySelector('svg'), vue.x, vue.y, vue.l, vue.h);
      pris = [reserve(vue, outils.x, outils.y, outils.l, outils.h)];
    }
    poserVue(source, vue.x, vue.y, l * vue.e, h * vue.e);
    pli.style.setProperty('--depliant-echelle', vue.e.toFixed(3));
    ranger(source, vue, depart, { pris, porte: PORTE });
    const px = (p[0] - vue.x) / vue.e, py = (p[1] - vue.y) / vue.e;
    pli.toggleAttribute('data-suite', large && px > 30 && px < l - 30 && py > entete.offsetHeight + PORTE - 24 && py < h - 20);
    const pres = cadrer(plan, bornes([p]), l, h, entete.offsetHeight + 10);
    poserVue(couverture, pres.x, pres.y, pres.l, pres.h);
    couverture.style.setProperty('--depliant-echelle', pres.e.toFixed(3));
    ranger(couverture, pres, depart, { pris: surFace(pres), porte: PORTE });
  });
}

export function init(section) {
  marquerJour(section.querySelector('[data-horaires]'), section.querySelector('[data-depliant-lignes]'));
  const pli = section.querySelector('[data-depliant]');
  if (!pli) return;
  brancherPli(pli);
  brancherPlan(section, pli);
}
