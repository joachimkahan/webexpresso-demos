/* Pied de page (LOT-154) : charge le module de la version du pied, à l'approche du pied.
   Chaque module src/js/pied/<version>.js exporte init(pied) (pied = l'élément <footer>) ; les chemins sont écrits en clair
   (contrôle scripts_charges). Sans JavaScript, le pied reste complet et lisible. */
const MODULES = {
  'footer-grand-nom': () => import('./pied/grand-nom.js'),
  'footer-invitation': () => import('./pied/invitation.js'),
  'footer-paysage': () => import('./pied/paysage.js'),
  'footer-registre': () => import('./pied/registre.js'),
  'footer-acces': () => import('./pied/acces.js'),
};

export function initPieds() {
  document.querySelectorAll('footer[data-pied]').forEach((pied) => {
    const version = pied.getAttribute('data-pied');
    if (!MODULES[version] || pied.dataset.piedPret) return;
    pied.dataset.piedPret = '1';
    MODULES[version]().then((m) => m.init(pied)).catch(() => {});
  });
}
