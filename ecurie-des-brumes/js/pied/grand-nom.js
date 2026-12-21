/* Pied de page, version footer-grand-nom (LOT-154) : ajuste le nom sur toute la largeur du conteneur (mesure à 100 px, puis taille posée
   par --gn-taille), le coupe en lignes entières (jamais dans un mot) et pose gn-revele quand le pied tient dans l'écran (révélation en
   couches, CSS). Sans script : repli par paliers de data-lettres, flux normal. */
export function init(pied) {
  const nom = pied.querySelector('.gn-nom');
  if (!nom) return;
  const mots = nom.textContent.trim().split(/\s+/);
  const cadre = nom.parentElement;
  const mq = window.matchMedia('(min-width: 720px)');
  const large = window.matchMedia('(min-width: 1024px)');
  const reduit = window.matchMedia('(prefers-reduced-motion: reduce)');

  /* largeur de chaque mot à 100 px, mesurée sur une sonde neuve (aucune transition en cours : en mouvement réduit, la taille du nom
     lue sur lui-même resterait celle d'avant) ; elle hérite de la famille et de la graisse du nom */
  function mesures() {
    const sonde = document.createElement('span');
    sonde.setAttribute('aria-hidden', 'true');
    sonde.className = 'gn-sonde';
    nom.appendChild(sonde);
    const largeur = (txt) => { sonde.textContent = txt; return sonde.getBoundingClientRect().width; };
    const larg = mots.map(largeur);
    const espace = Math.max(largeur('a a') - largeur('aa'), 0);
    nom.removeChild(sonde);
    return { larg, espace };
  }

  /* partage en n lignes qui minimise la plus large (programmation dynamique sur les mots) */
  function partage(larg, espace, n) {
    const m = larg.length;
    const somme = (i, j) => larg.slice(i, j).reduce((x, y) => x + y, 0) + espace * (j - i - 1);
    const memo = new Map();
    const meilleur = (i, k) => {
      if (k === 1) return { max: somme(i, m), coupes: [m] };
      const cle = i + ':' + k; if (memo.has(cle)) return memo.get(cle);
      let best = { max: Infinity, coupes: [] };
      for (let j = i + 1; j <= m - (k - 1); j++) {
        const r = meilleur(j, k - 1); const mx = Math.max(somme(i, j), r.max);
        if (mx < best.max) best = { max: mx, coupes: [j].concat(r.coupes) };
      }
      memo.set(cle, best); return best;
    };
    return meilleur(0, n);
  }

  function ajuste() {
    const cs = getComputedStyle(cadre);
    const dispo = cadre.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight);
    if (dispo <= 0) return;
    const { larg, espace } = mesures();
    const mini = (mq.matches ? 0.085 : 0.2) * dispo;
    const depart = mq.matches ? 1 : Math.min(2, mots.length);
    let choix = null;
    for (let n = depart; n <= mots.length; n++) {
      const p = partage(larg, espace, n);
      choix = { n, p, taille: 100 * dispo / p.max };
      if (choix.taille >= mini) break;
    }
    nom.dataset.ajuste = '1';
    nom.textContent = '';
    let i = 0;
    choix.p.coupes.forEach((j) => { const l = document.createElement('span'); l.className = 'gn-l'; l.textContent = mots.slice(i, j).join(' '); nom.appendChild(l); i = j; });
    nom.style.setProperty('--gn-taille', (choix.taille * 0.995).toFixed(2) + 'px');
    revele();
  }

  /* le pied ne se cale derrière la page qu'au premier défilement : posé dès l'arrivée, il se trouve sous le premier écran, et le
     navigateur compte son grand nom, invisible, comme dernier élément affiché (LCP à 5,5 s au lieu de 2,2 s sur test_35, D-618) */
  let defile = window.scrollY > 0;

  function revele() {
    pied.classList.remove('gn-revele');
    const ok = defile && large.matches && !reduit.matches && document.documentElement.dataset.mouvement !== 'aucun' && pied.offsetHeight <= window.innerHeight;
    pied.classList.toggle('gn-revele', ok);
  }

  ajuste();
  if (!defile) window.addEventListener('scroll', () => { defile = true; revele(); }, { passive: true, once: true });
  if (document.fonts) {
    const st = getComputedStyle(nom);
    if (document.fonts.load) document.fonts.load(st.fontWeight + ' 100px ' + st.fontFamily, nom.textContent).then(ajuste).catch(() => {});
    document.fonts.addEventListener && document.fonts.addEventListener('loadingdone', ajuste);
  }
  let t;
  window.addEventListener('resize', () => { clearTimeout(t); t = setTimeout(ajuste, 80); });
}
