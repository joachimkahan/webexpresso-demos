/* Contact (LOT-153) : charge le module de chaque version du bloc, à l'approche du bloc.
   Chaque module src/js/contact/<version>.js exporte init(section) ; les chemins sont écrits en clair (contrôle scripts_charges).
   Le formulaire lui-même reste géré par contact/form.js (validation, erreurs, double envoi), chargé pour toutes les versions. Sans JavaScript, tout reste lisible et le formulaire s'envoie. */
const MODULES = {
  'lettre': () => import('./contact/lettre.js'),
  'bon-de-commande': () => import('./contact/bon-de-commande.js'),
  'plan': () => import('./contact/plan.js'),
  'cases': () => import('./contact/cases.js'),
  'etapes': () => import('./contact/etapes.js'),
  'blocs': () => import('./contact/blocs.js'),
};

export function initContacts() {
  document.querySelectorAll('[data-contact]').forEach((section) => {
    const version = section.getAttribute('data-contact');
    if (!MODULES[version] || section.dataset.contactPret) return;
    section.dataset.contactPret = '1';
    MODULES[version]().then((m) => m.init(section)).catch(() => {});
  });
}
