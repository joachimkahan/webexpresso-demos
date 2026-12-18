/* Infos pratiques, version « reperes » (LOT-152) : la rangée de repères commande le plan dessiné.
   - Choisir un repère (clic, Entrée, Espace ; flèches, Début, Fin entre les repères) pose aria-pressed, data-mode (= show) et allume
     son calque (data-calque = data-choix) : trajet depuis le repère de départ (route), places de livraison, anneau de la zone, atelier.
   - Le plan se cadre sur ce qui compte (atelier, repères, trajets, places), au format de sa scène, et se recadre au redimensionnement ;
     un nom écrit sur le plan n'y est jamais coupé ni recouvert par l'adresse (cadre agrandi pour l'inclure, sinon nom caché).
   - L'étiquette de l'atelier reçoit son fond en pointe, à gauche du point ou à droite s'il y a plus de place ; les noms des repères
     passent à gauche du point au bord droit. Le mot vertical se réduit s'il dépasse la hauteur de la planche.
   - Un trajet se trace une seule fois, à sa première apparition dans l'écran (stroke-dashoffset, mouvement non réduit seulement).
   Sans ce script, tous les calques restent visibles et rien ne se cache. */
function points(el) {
  return [...(el.points || [])].map((p) => [p.x, p.y]);
}

export function init(section) {
  const racine = section.querySelector('.practical-info-reperes');
  const main = section.querySelector('[data-reperes]');
  const svg = main && main.querySelector('svg');
  if (!racine || !svg) return;
  const scene = svg.parentElement;
  const W = +svg.dataset.largeur || 1000;
  const H = +svg.dataset.hauteur || 700;
  const boutons = [...main.querySelectorAll('.practical-info-reperes-choix')];
  const trajets = [...svg.querySelectorAll('.plan-trajet')];
  const noms = [...svg.querySelectorAll('.practical-info-reperes-nom')];
  const atelier = svg.querySelector('.plan-atelier-point');
  const porte = svg.querySelector('[data-porte]');
  const mot = section.querySelector('[data-mot]');
  const reduit = matchMedia('(prefers-reduced-motion: reduce)');
  const traces = new Set();
  let vu = false;
  let courant = 0;

  trajets.forEach((t) => t.setAttribute('pathLength', '1'));

  /* points qui comptent : atelier, repères, trajets, places de livraison */
  const interet = [];
  if (atelier) interet.push([+atelier.getAttribute('cx'), +atelier.getAttribute('cy')]);
  svg.querySelectorAll('.plan-repere-point').forEach((c) => interet.push([+c.getAttribute('cx'), +c.getAttribute('cy')]));
  svg.querySelectorAll('.plan-trajet, .practical-info-reperes-livraison polyline').forEach((l) => interet.push(...points(l)));

  /* noms écrits sur le plan (rues, eau, lieux, repères) et adresse posée dessus */
  const ecrits = [...svg.querySelectorAll('.plan-nom, .practical-info-reperes-nom')];
  const adresse = scene.querySelector('.practical-info-reperes-adresse-plan');

  /* boîte d'un nom dans le repère du dessin (rotation comprise), depuis sa boîte à l'écran */
  function boite(el) {
    const r = el.getBoundingClientRect();
    const m = svg.getScreenCTM();
    if (!r.width || !m) return null;
    const inv = m.inverse();
    const a = new DOMPoint(r.left, r.top).matrixTransform(inv), b = new DOMPoint(r.right, r.bottom).matrixTransform(inv);
    return [a.x, a.y, b.x, b.y];
  }

  function poser(x0, y0, x1, y1, r) {
    let w = Math.max(x1 - x0, W * 0.55), h = Math.max(y1 - y0, H * 0.4);
    if (w / h < r) w = h * r; else h = w / r;
    if (w > W) { h *= W / w; w = W; }
    if (h > H) { w *= H / h; h = H; }
    const x = Math.min(Math.max((x0 + x1) / 2 - w / 2, 0), W - w);
    const y = Math.min(Math.max((y0 + y1) / 2 - h / 2, 0), H - h);
    svg.setAttribute('viewBox', `${x.toFixed(1)} ${y.toFixed(1)} ${w.toFixed(1)} ${h.toFixed(1)}`);
    etiquettes(x, x + w);
    return [x, y, x + w, y + h];
  }

  const dedans = (b, c) => b[0] >= c[0] && b[1] >= c[1] && b[2] <= c[2] && b[3] <= c[3];
  const touche = (b, c) => b[0] < c[2] && b[2] > c[0] && b[1] < c[3] && b[3] > c[1];
  const croise = (a, b) => a.left < b.right && a.right > b.left && a.top < b.bottom && a.bottom > b.top;

  /* cadrage : ce qui compte, avec une marge large puis serrée ; un nom à cheval sur le bord agrandit le cadre pour entrer entier.
     Un nom encore coupé (bord du plan), recouvert par l'adresse ou par un nom déjà posé se cache (ordre : eau, rues, lieux). */
  function cadrer() {
    const r = scene.clientWidth / Math.max(1, scene.clientHeight);
    if (!interet.length || !isFinite(r) || !r) return;
    ecrits.forEach((t) => t.classList.remove('is-cache'));
    const xs = interet.map((p) => p[0]), ys = interet.map((p) => p[1]);
    let cadre;
    for (const marge of [80, 24]) {
      let b = [Math.min(...xs) - marge, Math.min(...ys) - marge, Math.max(...xs) + marge, Math.max(...ys) + marge];
      cadre = poser(...b, r);
      const coupes = ecrits.map(boite).filter((n) => n && touche(n, cadre) && !dedans(n, cadre));
      coupes.forEach((n) => { b = [Math.min(b[0], n[0] - 6), Math.min(b[1], n[1] - 6), Math.max(b[2], n[2] + 6), Math.max(b[3], n[3] + 6)]; });
      cadre = poser(...b, r);
      if (!ecrits.map(boite).some((n) => n && touche(n, cadre) && !dedans(n, cadre))) break;
    }
    const ra = adresse && adresse.getBoundingClientRect();
    const poses = [];
    ecrits.forEach((t) => {
      const b = boite(t);
      if (!b) return;
      const rt = t.getBoundingClientRect();
      const autre = t.classList.contains('plan-nom') && poses.some((p) => croise(rt, p));
      if ((ra && ra.width && croise(rt, ra)) || autre || (touche(b, cadre) && !dedans(b, cadre))) t.classList.add('is-cache');
      else if (t.classList.contains('plan-nom')) poses.push(rt);
    });
  }

  function etiquettes(gauche, droite) {
    noms.forEach((t) => {
      t.setAttribute('text-anchor', 'start');
      t.setAttribute('dx', '16');
      const b = t.getBBox();
      if (b.width && b.x + b.width > droite - 10) {
        t.setAttribute('text-anchor', 'end');
        t.setAttribute('dx', '-16');
      }
    });
    if (!porte || !atelier) return;
    const texte = porte.querySelector('text');
    const fond = porte.querySelector('path');
    const px = +atelier.getAttribute('cx'), py = +atelier.getAttribute('cy');
    texte.setAttribute('text-anchor', 'end');
    texte.setAttribute('dx', '-34');
    let b = texte.getBBox();
    /* à droite du point seulement si la gauche manque de place et que la droite en offre davantage */
    const aDroite = b.x < gauche + 10 && droite - px > px - gauche;
    if (aDroite) {
      texte.setAttribute('text-anchor', 'start');
      texte.setAttribute('dx', '34');
      b = texte.getBBox();
    }
    if (!b.width) return;
    const hh = b.height + 16, haut = b.y + b.height / 2 - hh / 2, bas = haut + hh, ar = Math.min(8, hh / 3);
    const s = aDroite ? -1 : 1;
    const bord = aDroite ? b.x + b.width + 16 : b.x - 16;
    const pied = px - s * 22;
    const sens = aDroite ? 0 : 1;
    fond.setAttribute('d', `M${bord + s * ar} ${haut} H${pied} L${px - s * 9} ${py} L${pied} ${bas} H${bord + s * ar} `
      + `A${ar} ${ar} 0 0 ${sens} ${bord} ${bas - ar} V${haut + ar} A${ar} ${ar} 0 0 ${sens} ${bord + s * ar} ${haut} Z`);
  }

  function ajusterMot() {
    if (!mot) return;
    mot.style.removeProperty('--pr-mot-taille');
    if (!mot.clientHeight || mot.scrollHeight <= mot.clientHeight) return;
    const taille = parseFloat(getComputedStyle(mot).fontSize);
    mot.style.setProperty('--pr-mot-taille', `${Math.floor(taille * (mot.clientHeight / mot.scrollHeight) * 0.98)}px`);
  }

  function tracer(t) {
    if (!vu || traces.has(t) || reduit.matches) return;
    traces.add(t);
    t.classList.remove('is-attente');
    t.classList.add('is-trace');
  }

  function choisir(i, focus) {
    const b = boutons[i];
    if (!b) return;
    courant = i;
    boutons.forEach((x) => x.setAttribute('aria-pressed', x === b ? 'true' : 'false'));
    const mode = b.dataset.show || '';
    main.dataset.mode = mode;
    svg.querySelectorAll('[data-calque]').forEach((c) => c.classList.toggle('is-on', c.dataset.calque === b.dataset.choix));
    const route = mode === 'trajet' ? b.dataset.route || '' : '';
    trajets.forEach((t) => {
      const on = route !== '' && t.dataset.trajet === route;
      t.classList.toggle('is-on', on);
      if (on) tracer(t);
    });
    svg.querySelectorAll('.plan-repere, .practical-info-reperes-nom').forEach((r) => r.classList.toggle('is-on', route !== '' && r.dataset.repere === route));
    if (focus) b.focus();
  }

  boutons.forEach((b, k) => b.addEventListener('click', () => choisir(k)));
  const rangee = main.querySelector('[data-rangee]');
  if (rangee) {
    rangee.addEventListener('keydown', (e) => {
      const n = boutons.length;
      const k = { ArrowLeft: courant - 1, ArrowUp: courant - 1, ArrowRight: courant + 1, ArrowDown: courant + 1, Home: 0, End: n - 1 }[e.key];
      if (k === undefined || !boutons.includes(document.activeElement)) return;
      e.preventDefault();
      choisir((k + n) % n, true);
    });
  }

  racine.classList.add('is-pret');
  cadrer();
  ajusterMot();
  choisir(0);
  /* avant son tracé, le trajet du premier repère attend, non dessiné (aucun éclair du trait complet avant l'animation) */
  if (!reduit.matches) trajets.filter((t) => t.classList.contains('is-on')).forEach((t) => t.classList.add('is-attente'));
  if (window.ResizeObserver) {
    new ResizeObserver(() => { cadrer(); ajusterMot(); }).observe(scene);
  }

  /* le trajet du repère choisi se trace une fois, quand le plan arrive dans l'écran */
  const voir = () => {
    vu = true;
    trajets.filter((t) => t.classList.contains('is-on')).forEach(tracer);
  };
  if (!('IntersectionObserver' in window)) { voir(); return; }
  const io = new IntersectionObserver((entrees) => {
    if (entrees.some((e) => e.isIntersecting)) { io.disconnect(); voir(); }
  }, { threshold: 0.4 });
  io.observe(scene);
}
