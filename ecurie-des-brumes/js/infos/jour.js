/* Infos pratiques (LOT-182, versions visite et panneau) : marque la ligne d'horaires du jour (aria-current="date"). Les lignes lues par
   horaires.js suivent l'ordre des lignes écrites ; si l'une n'a pas été lue (jours inconnus), rien n'est marqué. */
import { heureDuSite } from '../horaires.js';

export function marquerJour(carte, liste) {
  if (!carte || !liste) return;
  let donnees;
  try { donnees = JSON.parse(carte.dataset.horaires); } catch (erreur) { return; }
  const lignes = [...liste.children];
  if (!donnees.semaine || donnees.semaine.length !== lignes.length) return;
  const { jour } = heureDuSite(donnees.fuseau, new URLSearchParams(window.location.search).get('maintenant'));
  const n = donnees.semaine.findIndex((l) => l.jours.includes(jour));
  if (n >= 0) lignes[n].setAttribute('aria-current', 'date');
}
