/* Prestations, version inventaire (LOT-146) : onglets (une fiche visible à la fois), choix de la section qui change le prix et le délai
   de toutes les fiches (lus dans les lignes de tarif du gabarit, aucun calcul), notes des valeurs ouvertes au toucher et à Entrée.
   Sans ce script, toutes les fiches restent empilées et lisibles. */
export function init(section) {
  const barre = section.querySelector('[data-inv-commandes]');
  const onglets = section.querySelector('[data-inv-onglets]');
  const fiches = [...section.querySelectorAll('[data-inv-fiche]')];
  if (!barre || !onglets || !fiches.length) return;
  const radios = [...section.querySelectorAll('.services-inventaire-choix input')];
  const exemples = section.querySelector('[data-inv-exemples]');
  const boutons = [];
  let choix = radios.length ? (radios.find((r) => r.checked) || radios[0]).value : '';

  function montrer(i) {
    fiches.forEach((f, k) => {
      f.hidden = k !== i;
      boutons[k].setAttribute('aria-selected', String(k === i));
      boutons[k].tabIndex = k === i ? 0 : -1;
    });
    fermerNotes();
  }
  fiches.forEach((f, i) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'services-inventaire-onglet';
    b.setAttribute('role', 'tab');
    b.id = `${f.id}-onglet`;
    b.setAttribute('aria-controls', f.id);
    b.textContent = f.dataset.nom;
    b.addEventListener('click', () => montrer(i));
    b.addEventListener('keydown', (e) => {
      const n = fiches.length;
      const k = { ArrowRight: (i + 1) % n, ArrowLeft: (i - 1 + n) % n, Home: 0, End: n - 1 }[e.key];
      if (k === undefined) return;
      e.preventDefault();
      montrer(k);
      boutons[k].focus();
    });
    onglets.appendChild(b);
    boutons.push(b);
    f.setAttribute('role', 'tabpanel');
    f.setAttribute('aria-labelledby', b.id);
  });
  if (fiches.length < 2) onglets.hidden = true;

  function prix() {
    fiches.forEach((f) => {
      const lignes = [...f.querySelectorAll('.services-inventaire-tarifs li')];
      const ligne = lignes.find((l) => l.dataset.choix === choix);
      lignes.forEach((l) => (l === ligne ? l.setAttribute('aria-current', 'true') : l.removeAttribute('aria-current')));
      if (!ligne) return;
      const val = f.querySelector('[data-inv-val]');
      if (val) {
        val.textContent = ligne.lastElementChild.textContent;
        f.querySelectorAll('.services-inventaire-unite').forEach((u) => (u.hidden = true));
      }
      const duree = f.querySelector('[data-inv-duree]');
      if (duree && ligne.dataset.duree) duree.textContent = ligne.dataset.duree;
    });
    const r = radios.find((x) => x.value === choix);
    if (exemples && r) exemples.textContent = r.dataset.hint || '';
  }
  radios.forEach((r) => r.addEventListener('change', () => { choix = r.value; prix(); }));

  const valeurs = [...section.querySelectorAll('button.services-inventaire-valeur')];
  function fermerNotes() {
    valeurs.forEach((v) => v.setAttribute('aria-expanded', 'false'));
  }
  valeurs.forEach((v) => {
    v.setAttribute('aria-expanded', 'false');
    v.addEventListener('click', () => {
      const ouvert = v.getAttribute('aria-expanded') === 'true';
      fermerNotes();
      v.setAttribute('aria-expanded', String(!ouvert));
    });
  });
  section.addEventListener('keydown', (e) => { if (e.key === 'Escape') fermerNotes(); });
  document.addEventListener('click', (e) => { if (!section.contains(e.target) || !e.target.closest('.services-inventaire-valeur')) fermerNotes(); });

  barre.hidden = fiches.length < 2 && !radios.length;
  section.classList.add('services-inventaire-actif');
  prix();
  montrer(0);
}
