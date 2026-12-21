/* Infos pratiques, version « panneau » (LOT-182) : marque la ligne du jour ; l'état d'ouverture vient de horaires.js. */
import { marquerJour } from './jour.js';

export function init(section) {
  marquerJour(section.querySelector('[data-horaires]'), section.querySelector('[data-panneau-lignes]'));
}
