/* faq-tiroir (LOT-152) : une seule question ouverte, la photo suit la question ouverte (sinon la photo générale), flèches / Début / Fin entre les questions,
   Échap referme, l'adresse #<ancre>-qN ouvre la question. Sans ce script, tout reste lisible. */
export function init(section) {
  const items = [...section.querySelectorAll('details.faq-tiroir-item')];
  const photos = [...section.querySelectorAll('.faq-tiroir-photo')];
  if (!items.length) return;

  const montrer = (cle) => photos.forEach((p) => p.classList.toggle('is-on', p.dataset.key === cle));
  const synchroniser = () => {
    const ouverte = items.find((d) => d.open);
    const cle = ouverte && ouverte.dataset.image;
    montrer(cle && photos.some((p) => p.dataset.key === cle) ? cle : 'defaut');
  };

  items.forEach((d, i) => {
    const titre = d.querySelector('summary');
    d.addEventListener('toggle', () => {
      if (d.open) items.forEach((x) => { if (x !== d && x.open) x.open = false; });
      synchroniser();
    });
    d.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && d.open) { d.open = false; titre.focus(); e.preventDefault(); return; }
      if (e.target !== titre) return;
      const cible = { ArrowDown: items[Math.min(i + 1, items.length - 1)], ArrowUp: items[Math.max(i - 1, 0)], Home: items[0], End: items[items.length - 1] }[e.key];
      if (cible) { e.preventDefault(); cible.querySelector('summary').focus(); }
    });
  });

  const depuisAdresse = () => {
    const d = items.find((x) => x.id && '#' + x.id === location.hash);
    if (d) d.open = true;
  };
  window.addEventListener('hashchange', depuisAdresse);
  depuisAdresse();
  synchroniser();
}
