/* Questions fréquentes, version « sommaire » (LOT-152) : le sommaire des thèmes devient des onglets (flèches, Début, Fin), un seul thème visible,
   le nombre de questions de chaque thème est écrit d'après les panneaux (libellés lus dans data-un / data-plusieurs), une adresse #question ouvre la question et son thème.
   Sans ce script, tous les thèmes restent écrits à la suite. */
export function init(section) {
  const liste = section.querySelector('.faq-sommaire-liste');
  if (!liste) return;
  const reduit = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const onglets = [...liste.querySelectorAll('.faq-sommaire-onglet')];
  const panneaux = onglets.map((o) => document.getElementById(o.getAttribute('aria-controls')));
  const un = liste.dataset.un || '';
  const plusieurs = liste.dataset.plusieurs || '';

  onglets.forEach((o, i) => {
    const nb = panneaux[i] ? panneaux[i].querySelectorAll('details').length : 0;
    if (!nb) { o.parentNode.remove(); if (panneaux[i]) panneaux[i].remove(); return; }
    const n = o.querySelector('.faq-sommaire-nombre');
    if (n) n.textContent = nb + ' ' + (nb > 1 ? plusieurs : un);
  });
  const vivants = onglets.filter((o) => o.isConnected);
  if (!vivants.length) return;
  const pans = vivants.map((o) => document.getElementById(o.getAttribute('aria-controls')));

  function activer(i) {
    pans.forEach((p, k) => {
      p.classList.toggle('est-actif', k === i);
      if (k === i) p.removeAttribute('inert'); else p.setAttribute('inert', '');
    });
    vivants.forEach((o, k) => { o.setAttribute('aria-selected', k === i ? 'true' : 'false'); o.tabIndex = k === i ? 0 : -1; });
    const li = vivants[i].parentNode;
    if (liste.scrollWidth > liste.clientWidth) liste.scrollTo({ left: li.offsetLeft - (liste.clientWidth - li.offsetWidth) / 2, behavior: reduit ? 'auto' : 'smooth' });
  }
  const horizontal = () => matchMedia('(max-width: 860px)').matches;
  const orienter = () => liste.setAttribute('aria-orientation', horizontal() ? 'horizontal' : 'vertical');
  const fin = () => { if (liste.scrollWidth - liste.scrollLeft - liste.clientWidth < 4) liste.setAttribute('data-fin', ''); else liste.removeAttribute('data-fin'); };

  vivants.forEach((o, i) => {
    o.addEventListener('click', () => activer(i));
    o.addEventListener('keydown', (e) => {
      const n = vivants.length;
      let j = null;
      if (e.key === 'ArrowDown' || e.key === 'ArrowRight') j = (i + 1) % n;
      else if (e.key === 'ArrowUp' || e.key === 'ArrowLeft') j = (i - 1 + n) % n;
      else if (e.key === 'Home') j = 0;
      else if (e.key === 'End') j = n - 1;
      if (j === null) return;
      e.preventDefault();
      vivants[j].focus();
      activer(j);
    });
  });

  function depuisAdresse(defiler) {
    const cible = location.hash.length > 1 ? document.getElementById(decodeURIComponent(location.hash.slice(1))) : null;
    if (!cible || !section.contains(cible)) return false;
    if (cible.tagName === 'DETAILS') cible.open = true;
    const p = cible.closest('.faq-sommaire-panneau');
    if (p && pans.includes(p)) activer(pans.indexOf(p));
    if (defiler) requestAnimationFrame(() => cible.scrollIntoView({ block: 'center', behavior: reduit ? 'auto' : 'smooth' }));
    return true;
  }

  section.classList.add('is-pret');
  orienter();
  activer(0);
  depuisAdresse(!!location.hash);
  fin();
  liste.addEventListener('scroll', fin, { passive: true });
  addEventListener('resize', () => { orienter(); fin(); }, { passive: true });
  addEventListener('hashchange', () => depuisAdresse(true));
}
