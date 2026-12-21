/* Infos pratiques, version « visite » (LOT-182) : marque la ligne du jour et cadre le plan (plan-cadre.js). Le cadre montre le trajet le
   plus court, de son repère jusqu'à la porte, assez près pour que les rues se lisent ; --visite-echelle (unités du plan par pixel
   d'écran) garde aux noms, points et traits leur taille à l'écran ; un nom sans place libre s'efface (il reste dans les conseils et
   l'adresse). Sans ce script, le plan entier se lit. Aucune phrase écrite ici. */
import { marquerJour } from './jour.js';
import { bornes, cadrer, choisirTrajet, poserVue, ranger, suivre } from './plan-cadre.js';

export function init(section) {
  marquerJour(section.querySelector('[data-horaires]'), section.querySelector('[data-visite-lignes]'));
  const figure = section.querySelector('[data-visite-plan]');
  const svg = figure && figure.querySelector('svg');
  if (!svg) return;
  const plan = { l: +svg.dataset.largeur || 1000, h: +svg.dataset.hauteur || 700 };
  const porte = svg.querySelector('[data-nom="atelier"]');
  const trajet = choisirTrajet(svg, plan);
  const zone = bornes([[+porte.dataset.x, +porte.dataset.y], ...(trajet ? trajet.pts : [])]);
  suivre(section, [svg], () => {
    // section au rendu différé ou cadre pas encore mis en page : le prochain changement de taille repassera ici
    const l = svg.clientWidth, h = svg.clientHeight;
    if (l < 120 || h < 120) return;
    const vue = cadrer(plan, zone, l, h);
    poserVue(svg, vue.x, vue.y, vue.l, vue.h);
    svg.style.setProperty('--visite-echelle', vue.e.toFixed(3));
    ranger(svg, vue, trajet && trajet.n.dataset.trajet);
  });
  // le chemin apparaît une fois, à l'arrivée du plan
  if (!('IntersectionObserver' in window) || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  if (figure.getBoundingClientRect().top < window.innerHeight) return;
  figure.classList.add('is-attente');
  const io = new IntersectionObserver((vues) => {
    if (!vues.some((v) => v.isIntersecting)) return;
    io.disconnect();
    figure.classList.remove('is-attente');
  }, { threshold: 0.35 });
  io.observe(figure);
}
