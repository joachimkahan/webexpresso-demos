/* Infos pratiques, version « bon » (LOT-182) : remplit la ligne « Aujourd'hui » (case cochée et phrase courte, mêmes calculs que
   horaires.js, ?maintenant=AAAA-MM-JJThh:mm compris) et pose le tampon une seule fois, à son arrivée à l'écran. Sans ce script, la
   ligne du jour reste cachée et le tampon est déjà posé. Aucune phrase écrite ici : les textes viennent des attributs du gabarit. */
import { heureDuSite, statut } from '../horaires.js';

function remplirJour(racine) {
  const ligne = racine.querySelector('[data-bon-jour]');
  if (!ligne) return;
  let donnees, ui;
  try {
    donnees = JSON.parse(racine.dataset.bonHoraires);
    ui = JSON.parse(racine.dataset.bonUi);
  } catch (erreur) { return; }
  if (!donnees.semaine || !donnees.semaine.length) return;
  // la case dit déjà « ouvert » ou « fermé » : la phrase ne garde que la suite (« jusqu'à 19 h », « ouvre lundi à 9 h »)
  const courts = { ...ui, statutOuvert: racine.dataset.lJusqua, statutOuvreAujourdhui: racine.dataset.lOuvreA, statutOuvreLe: racine.dataset.lOuvreLe, jourFerme: '' };
  const simulee = new URLSearchParams(window.location.search).get('maintenant');
  const etat = ligne.querySelector('[data-bon-etat]');
  const rafraichir = () => {
    const { genre, texte } = statut(donnees, courts, heureDuSite(donnees.fuseau, simulee));
    if (etat.textContent !== texte) etat.textContent = texte;
    // sur rendez-vous : aucune case, la phrase suffit
    const choix = genre === 'rdv' ? '' : genre === 'ouvert' ? 'oui' : 'non';
    ligne.querySelectorAll('[data-bon-case]').forEach((c) => c.toggleAttribute('data-cochee', c.dataset.bonCase === choix));
    ligne.hidden = false;
  };
  rafraichir();
  if (!simulee) window.setInterval(rafraichir, 60000);
}

export function init(section) {
  const racine = section.querySelector('.practical-info-bon');
  if (!racine) return;
  remplirJour(racine);
  const tampon = racine.querySelector('[data-bon-tampon]');
  if (!tampon || !('IntersectionObserver' in window) || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  if (tampon.getBoundingClientRect().top < window.innerHeight) return; // déjà à l'écran : il ne disparaît pas pour revenir
  tampon.classList.add('is-leve');
  const io = new IntersectionObserver((vues) => {
    if (!vues.some((x) => x.isIntersecting)) return;
    io.disconnect();
    window.setTimeout(() => tampon.classList.remove('is-leve'), 200);
  }, { threshold: 0.6 });
  io.observe(tampon);
}
