/* Prestations, version « defile » (LOT-146, maquette 2) : Précédent / compteur / Suivant, option « + » qui ajoute son prix.
   Sur ordinateur, la photo suivante recouvre la précédente en se détourant (clip-path, CSS) ; au téléphone, défilement natif à arrêts.
   Les libellés viennent d'attributs data-libelle-* posés par le gabarit ; les nombres (data-base, data-delta) aussi. */
export function init(section) {
  const racine = section.querySelector('[data-defile]');
  if (!racine) return;
  const piste = racine.querySelector('[data-defile-piste]');
  const vues = [...racine.querySelectorAll('[data-defile-vue]')];
  const n = vues.length;
  const L = racine.dataset;
  const bureau = matchMedia('(min-width: 900px)');
  const reduit = matchMedia('(prefers-reduced-motion: reduce)');
  const euro = (v) => new Intl.NumberFormat('fr-FR').format(v) + ' €';
  const signe = (v) => (v < 0 ? '− ' : '+ ') + new Intl.NumberFormat('fr-FR').format(Math.abs(v)) + ' €';
  let i = 0;
  let minuterie;

  /* l'option « + » devient un vrai bouton à bascule ; le total est annoncé */
  vues.forEach((vue) => {
    const total = vue.querySelector('[data-defile-total]');
    const montant = vue.querySelector('[data-base]');
    const base = montant ? Number(montant.dataset.base) : null;
    const options = [...vue.querySelectorAll('[data-defile-option]')];
    const actifs = new Set();
    const maj = () => {
      if (!actifs.size) { total.textContent = ''; return; }
      let somme = 0;
      actifs.forEach((o) => { somme += Number(o.dataset.delta) || 0; });
      total.textContent = base !== null ? `${L.libelleTotal} : ${euro(base + somme)}` : `${L.libelleSupplement} : ${signe(somme)}`;
    };
    options.forEach((o) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = o.className;
      b.setAttribute('aria-pressed', 'false');
      b.replaceChildren(...Array.from(o.childNodes, (n) => n.cloneNode(true)));
      const delta = Number(o.dataset.delta);
      if (!Number.isNaN(delta)) b.querySelector('.services-defile-delta').textContent = signe(delta);
      b.dataset.delta = o.dataset.delta;
      b.addEventListener('click', () => {
        const actif = b.getAttribute('aria-pressed') !== 'true';
        b.setAttribute('aria-pressed', String(actif));
        actif ? actifs.add(b) : actifs.delete(b);
        maj();
      });
      o.replaceWith(b);
    });
  });

  if (n < 2) { vues.forEach((v) => v.classList.add('actif')); return; }

  racine.setAttribute('role', 'group');
  racine.setAttribute('aria-roledescription', 'carrousel');
  racine.setAttribute('aria-label', L.libelleRegion);
  racine.tabIndex = 0;

  const cmd = document.createElement('div');
  cmd.className = 'services-defile-cmd';
  const bouton = (dir) => { const x = document.createElement('button'); x.type = 'button'; x.dataset.dir = dir; return x; };
  const compteur = document.createElement('output');
  compteur.setAttribute('aria-hidden', 'true');
  cmd.append(bouton('prev'), compteur, bouton('next'));
  cmd.querySelector('[data-dir="prev"]').textContent = L.libellePrecedent;
  cmd.querySelector('[data-dir="next"]').textContent = L.libelleSuivant;
  const note = racine.querySelector('.services-defile-note');
  racine.insertBefore(cmd, note);
  const sortie = cmd.querySelector('output');
  const suivi = document.createElement('p');
  suivi.className = 'services-defile-suivi';
  suivi.setAttribute('aria-live', 'polite');
  racine.appendChild(suivi);

  function maj() {
    vues.forEach((v, k) => v.classList.toggle('actif', k === i));
    sortie.textContent = `${i + 1}/${n}`;
    suivi.textContent = `${L.libellePrestation} ${i + 1} ${L.libelleSur} ${n} : ${vues[i].getAttribute('aria-label')}`;
  }

  function aller(k, dir) {
    k = (k + n) % n;
    if (k === i) return;
    if (bureau.matches) {
      racine.dataset.dir = dir || (k > i ? 'next' : 'prev');
      vues[i].classList.add('sortant');
      void racine.offsetWidth;
      i = k;
      maj();
      clearTimeout(minuterie);
      minuterie = setTimeout(() => vues.forEach((v) => v.classList.remove('sortant')), 800);
    } else {
      i = k;
      maj();
      piste.scrollTo({ left: k * piste.clientWidth, behavior: reduit.matches ? 'auto' : 'smooth' });
    }
  }

  cmd.addEventListener('click', (e) => {
    const b = e.target.closest('button');
    if (b) aller(i + (b.dataset.dir === 'next' ? 1 : -1), b.dataset.dir);
  });
  racine.addEventListener('keydown', (e) => {
    if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return;
    if (e.target.closest('input, select, textarea')) return;
    if (!bureau.matches && e.target !== racine && !e.target.closest('.services-defile-cmd')) return;
    e.preventDefault();
    aller(i + (e.key === 'ArrowRight' ? 1 : -1), e.key === 'ArrowRight' ? 'next' : 'prev');
  });

  let relais;
  piste.addEventListener('scroll', () => {
    if (bureau.matches) return;
    clearTimeout(relais);
    relais = setTimeout(() => {
      const k = Math.round(piste.scrollLeft / piste.clientWidth);
      if (k !== i && k >= 0 && k < n) { i = k; maj(); }
    }, 80);
  }, { passive: true });
  bureau.addEventListener('change', () => {
    vues.forEach((v) => v.classList.remove('sortant'));
    if (!bureau.matches) piste.scrollLeft = i * piste.clientWidth;
  });

  /* les photos suivantes doivent être prêtes avant d'être révélées */
  if (bureau.matches) vues.forEach((v) => { const im = v.querySelector('img'); if (im) im.loading = 'eager'; });

  /* ?vue=N ouvre la prestation N (captures et liens de démonstration) */
  const q = Number(new URLSearchParams(location.search).get('vue'));
  if (q >= 1 && q <= n) {
    i = q - 1;
    maj();
    if (!bureau.matches) requestAnimationFrame(() => { piste.scrollLeft = i * piste.clientWidth; });
  } else maj();
}
