/* Infos pratiques, version « aquarelle » (LOT-152) : pose les repères-boutons sur le plan (coordonnées data-x / data-y dans le repère
   data-largeur × data-hauteur du plan), un seul enfoncé à la fois (aria-pressed, l'atelier « Ici » au départ) ; la légende suit la
   souris, le focus clavier et le toucher, et allume la ligne de même repère dans la colonne « à pied » et son trajet sur le plan.
   Flèches, Début et Fin passent d'un repère à l'autre, Échap revient à l'atelier. Au téléphone, le plan défile et se cadre sur
   l'atelier. Le lavis se peint une fois à l'arrivée (classe is-peint). La ligne du jour des horaires est marquée (aria-current),
   calculée par horaires.js (heure de Paris). Sans ce script, les points du partiel et la colonne « à pied » suffisent. */
import { heureDuSite } from '../horaires.js';

export function init(section) {
  const racine = section.querySelector('[data-aquarelle]');
  if (!racine) return;
  marquerAujourdhui(racine);
  /* le mot très grand tient sur une ligne ; trop long (contenu imprévu), il quitte le plan et prend la taille d'un titre */
  const mot = racine.querySelector('.practical-info-aquarelle-mot');
  if (mot) {
    const mesurer = () => {
      mot.classList.remove('is-long');
      const taille = parseFloat(getComputedStyle(mot).fontSize) || 1;
      mot.classList.toggle('is-long', mot.offsetHeight > taille * 1.3 || mot.scrollWidth > mot.clientWidth + 1 || mot.offsetWidth > racine.clientWidth);
    };
    mesurer();
    if (document.fonts) document.fonts.ready.then(mesurer);
    addEventListener('resize', mesurer, { passive: true });
  }
  const plan = racine.querySelector('[data-plan]');
  if (!plan) return;
  const largeur = Number(plan.dataset.largeur) || 1;
  const hauteur = Number(plan.dataset.hauteur) || 1;
  const reperes = [...plan.querySelectorAll('.practical-info-aquarelle-repere')];
  const lignes = [...racine.querySelectorAll('.practical-info-aquarelle-acces li[data-repere]')];
  const trajets = [...plan.querySelectorAll('.plan-trajet')];
  plan.style.setProperty('--pia-ratio', String(largeur / hauteur));
  reperes.forEach((b) => {
    b.style.setProperty('--pia-x', `${(Number(b.dataset.x) / largeur) * 100}%`);
    b.style.setProperty('--pia-y', `${(Number(b.dataset.y) / hauteur) * 100}%`);
  });
  racine.classList.add('is-pret');
  /* la légende de l'atelier part vers la droite ; si elle sortirait du plan, elle part vers la gauche */
  const atelier = plan.querySelector('.practical-info-aquarelle-ici');
  const legende = atelier && atelier.querySelector('.practical-info-aquarelle-leg');
  const placer = () => {
    if (!legende) return;
    atelier.classList.remove('is-gauche');
    atelier.classList.toggle('is-gauche', legende.getBoundingClientRect().right > plan.getBoundingClientRect().right);
  };
  placer();
  if (document.fonts) document.fonts.ready.then(placer);
  addEventListener('resize', placer, { passive: true });

  let enfonce = reperes.find((b) => b.getAttribute('aria-pressed') === 'true') || reperes[0];
  const ici = enfonce;
  function voir(b) {
    reperes.forEach((x) => x.classList.toggle('is-vu', x === b));
    const id = b.dataset.repere;
    lignes.forEach((li) => li.toggleAttribute('data-actif', li.dataset.repere === id));
    trajets.forEach((t) => t.classList.toggle('is-actif', t.dataset.trajet === id));
  }
  function enfoncer(b) {
    enfonce = b;
    reperes.forEach((x) => x.setAttribute('aria-pressed', x === b ? 'true' : 'false'));
    voir(b);
  }
  voir(enfonce);

  reperes.forEach((b) => {
    b.addEventListener('click', () => enfoncer(b));
    b.addEventListener('focus', () => voir(b));
    b.addEventListener('blur', () => voir(enfonce));
    b.addEventListener('pointerenter', (e) => { if (e.pointerType === 'mouse') voir(b); });
    b.addEventListener('pointerleave', (e) => { if (e.pointerType === 'mouse') voir(document.activeElement && reperes.includes(document.activeElement) ? document.activeElement : enfonce); });
    b.addEventListener('keydown', (e) => {
      const i = reperes.indexOf(b);
      const aller = { ArrowRight: i + 1, ArrowDown: i + 1, ArrowLeft: i - 1, ArrowUp: i - 1, Home: 0, End: reperes.length - 1 }[e.key];
      if (aller !== undefined) {
        e.preventDefault();
        reperes[(aller + reperes.length) % reperes.length].focus();
      } else if (e.key === 'Escape' && ici) {
        enfoncer(ici);
        ici.focus();
      }
    });
  });

  /* téléphone : le plan déborde, il défile et se cadre sur l'atelier */
  const defile = racine.querySelector('[data-defile]');
  const cadrer = () => {
    if (defile.scrollWidth > defile.clientWidth + 2) {
      defile.setAttribute('tabindex', '0');
      defile.setAttribute('role', 'region');
      defile.setAttribute('aria-label', defile.dataset.nom || '');
      if (!defile.dataset.cadre && ici) {
        defile.dataset.cadre = '1';
        defile.scrollLeft = Math.max(0, (plan.offsetWidth * Number(ici.dataset.x)) / largeur - defile.clientWidth * 0.42);
      }
    } else {
      ['tabindex', 'role', 'aria-label'].forEach((a) => defile.removeAttribute(a));
    }
  };
  cadrer();
  addEventListener('resize', cadrer, { passive: true });

  /* le lavis se peint une fois, quand le plan arrive à l'écran */
  if ('IntersectionObserver' in window) {
    const io = new IntersectionObserver((entrees) => {
      if (entrees.some((e) => e.isIntersecting)) {
        plan.classList.add('is-peint');
        io.disconnect();
      }
    }, { threshold: 0.15 });
    io.observe(plan);
  } else plan.classList.add('is-peint');
}

/* ligne du jour : les lignes d'horaires suivent l'ordre de la semaine lue par horaires.js ; si une ligne n'a pas été lue (jours
   inconnus), les deux listes ne correspondent plus et rien n'est marqué */
function marquerAujourdhui(racine) {
  const liste = racine.querySelector('[data-lignes]');
  if (!liste || !racine.dataset.horaires) return;
  let donnees;
  try { donnees = JSON.parse(racine.dataset.horaires); } catch (erreur) { return; }
  const lis = [...liste.children];
  if (!donnees.semaine || donnees.semaine.length !== lis.length) return;
  const maintenant = heureDuSite(donnees.fuseau, new URLSearchParams(location.search).get('maintenant'));
  const i = donnees.semaine.findIndex((l) => l.jours.includes(maintenant.jour));
  lis.forEach((li, n) => (n === i ? li.setAttribute('aria-current', 'date') : li.removeAttribute('aria-current')));
}
