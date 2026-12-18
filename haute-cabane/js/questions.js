/* Questions fréquentes (LOT-152) : charge le module de chaque version du bloc, à l'approche du bloc.
   Chaque module src/js/questions/<version>.js exporte init(section) ; les chemins sont écrits en clair (contrôle scripts_charges). Sans JavaScript, tout le contenu reste lisible. */
const MODULES = {
  'sommaire': () => import('./questions/sommaire.js'),
  'tiroir': () => import('./questions/tiroir.js')
};

export function initQuestions() {
  document.querySelectorAll('[data-questions]').forEach((section) => {
    const version = section.getAttribute('data-questions');
    if (!MODULES[version] || section.dataset.versionPrete) return;
    section.dataset.versionPrete = '1';
    MODULES[version]().then((m) => m.init(section)).catch(() => section.setAttribute('data-sans-sommaire', '')); // module introuvable : la liste complète revient (faq-sommaire.css)
  });
}
