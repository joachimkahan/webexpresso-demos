/* Matières, version loupe (LOT-151, maquette 5) : une matière à la fois, choisie par les noms (boutons aria-pressed : flèches, Début, Fin)
   ou par précédente / suivante ; le compteur suit. Le carré de loupe (role="slider", écrit par le gabarit) passe dans la photo de la matière
   montrée : il suit la souris, se tire au doigt (un glisser horizontal sur la photo le déplace aussi ; le défilement vertical reste au
   navigateur) et se déplace aux flèches du clavier (Maj : grands pas ; Début, Fin) ; aria-valuetext dit sa place (ui.matieresLoupePosition).
   Le détail à côté montre la zone sous le carré : image du détail (ou l'échantillon) agrandie à l'échelle de la photo, puis décalée.
   Positions posées en variables (--x, --y, --loupe-*) sur la vue active. À l'arrivée, le carré glisse une seule fois jusqu'à sa place
   (sauf mouvement réduit ou geste déjà fait). */
export function init(section) {
    const matieres = [...section.querySelectorAll('.materials-loupe-matiere')];
    if (!matieres.length) return;
    const noms = [...section.querySelectorAll('.materials-loupe-nom')];
    const rang = section.querySelector('.materials-loupe-rang');
    const annonce = section.querySelector('.materials-loupe-annonce');
    const carre = section.querySelector('.materials-loupe-carre');
    const reduit = matchMedia('(prefers-reduced-motion: reduce)');
    const etroit = matchMedia('(max-width: 899.98px)');
    const modele = (carre && carre.dataset.position) || '{x} %, {y} %';
    const G = { sw: 0, sh: 0, dw: 0, dh: 0, lw: 0, lh: 0, s: 1 };
    let courante = -1, vue = null, cx = 0.5, cy = 0.5, touche = false, glisse = 0, attente = 0;
    // place de départ du carré : le point d'intérêt de la photo (image.focus du contenu, écrit en data-focus), sinon son centre
    const DEPART = { left: 0.2, right: 0.8, top: 0.2, bottom: 0.8 };
    const partir = () => {
        const mots = (vue?.querySelector('.materials-loupe-photo')?.dataset.focus || '').split('-');
        cx = DEPART[mots.find((m) => m === 'left' || m === 'right')] ?? 0.5;
        cy = DEPART[mots.find((m) => m === 'top' || m === 'bottom')] ?? 0.5;
    };
    const borne = (v, a, b) => Math.max(a, Math.min(b, v));
    const px = (v) => `${Math.round(v * 100) / 100}px`;

    function mesurer() {
        if (!vue) return;
        const cadre = vue.querySelector('.materials-loupe-cadre');
        const fenetre = vue.querySelector('.materials-loupe-fenetre');
        G.sw = cadre.clientWidth; G.sh = cadre.clientHeight; G.dw = fenetre.clientWidth; G.dh = fenetre.clientHeight;
        if (!G.sw || !G.sh || !G.dw || !G.dh) { G.lw = 0; return; }
        G.lw = (etroit.matches ? 0.28 : 0.16) * G.sw;
        G.lh = G.lw * G.dh / G.dw;
        if (G.lh > G.sh * 0.9) { G.lh = G.sh * 0.9; G.lw = G.lh * G.dw / G.dh; }
        G.s = G.dw / G.lw;
        vue.style.setProperty('--loupe-lw', px(G.lw));
        vue.style.setProperty('--loupe-lh', px(G.lh));
        vue.style.setProperty('--loupe-iw', px(G.sw * G.s));
        vue.style.setProperty('--loupe-ih', px(G.sh * G.s));
    }

    function poser() {
        if (!vue || !carre) return;
        if (G.sw && G.lw) {
            const x = borne(cx * G.sw - G.lw / 2, 0, G.sw - G.lw), y = borne(cy * G.sh - G.lh / 2, 0, G.sh - G.lh);
            cx = (x + G.lw / 2) / G.sw; cy = (y + G.lh / 2) / G.sh;
            vue.style.setProperty('--x', px(x));
            vue.style.setProperty('--y', px(y));
            vue.style.setProperty('--loupe-dx', px(-x * G.s));
            vue.style.setProperty('--loupe-dy', px(-y * G.s));
        } else {
            cx = borne(cx, 0, 1); cy = borne(cy, 0, 1);
        }
        const gx = Math.round(cx * 100), gy = Math.round(cy * 100);
        carre.setAttribute('aria-valuenow', String(gx));
        carre.setAttribute('aria-valuetext', modele.replace('{x}', String(gx)).replace('{y}', String(gy)));
    }

    function arreterGlisse() { if (glisse) { cancelAnimationFrame(glisse); glisse = 0; } }

    function montrer(n, depuis) {
        n = (n + matieres.length) % matieres.length;
        if (n === courante) return;
        const sens = n > courante ? 1 : -1, premier = courante < 0;
        courante = n;
        matieres.forEach((m, k) => m.classList.toggle('est-active', k === n));
        noms.forEach((b, k) => b.setAttribute('aria-pressed', k === n ? 'true' : 'false'));
        if (rang) rang.textContent = String(n + 1);
        const nom = matieres[n].querySelector('.materials-loupe-nom-grand');
        if (annonce && !premier) annonce.textContent = `${n + 1} / ${matieres.length} : ${nom ? nom.textContent : ''}`;
        arreterGlisse();
        if (vue) ['--x', '--y'].forEach((v) => vue.style.removeProperty(v));
        vue = matieres[n].querySelector('.materials-loupe-vue');
        if (carre) {
            carre.hidden = !vue;
            if (vue) vue.querySelector('.materials-loupe-cadre').appendChild(carre);
        }
        if (premier || (vue && vue.querySelector('[data-focus]'))) partir();
        mesurer(); poser();
        // fondu court au clic ou au toucher ; aucun au clavier (flèches répétées : changement immédiat)
        if (!premier && !depuis && !reduit.matches && matieres[n].animate) {
            matieres[n].animate([{ opacity: 0, transform: `translateX(${sens * 16}px)` }, { opacity: 1, transform: 'none' }],
                { duration: 280, easing: 'cubic-bezier(0.23, 1, 0.32, 1)' });
        }
        if (depuis) depuis.focus({ preventScroll: true });
    }

    noms.forEach((b, k) => b.addEventListener('click', () => montrer(k)));
    const groupe = section.querySelector('.materials-loupe-noms');
    if (groupe) groupe.addEventListener('keydown', (e) => {
        const i = noms.indexOf(document.activeElement);
        if (i < 0) return;
        const cible = { ArrowRight: i + 1, ArrowDown: i + 1, ArrowLeft: i - 1, ArrowUp: i - 1, Home: 0, End: noms.length - 1 }[e.key];
        if (cible === undefined) return;
        e.preventDefault();
        const k = (cible + noms.length) % noms.length;
        montrer(k, noms[k]);
    });
    section.querySelectorAll('.materials-loupe-fleche').forEach((b) => b.addEventListener('click', () => montrer(courante + Number(b.dataset.pas || 1))));

    // à partir de 900 px, les noms tiennent sur une ligne qui glisse de côté (D-611) : bord droit fondu tant qu'il reste des noms à voir, nom choisi amené en vue
    if (groupe) {
        const marquer = () => {
            groupe.toggleAttribute('data-deborde', groupe.scrollWidth > groupe.clientWidth + 1);
            groupe.toggleAttribute('data-fin', groupe.scrollLeft + groupe.clientWidth >= groupe.scrollWidth - 2);
        };
        if ('ResizeObserver' in window) new ResizeObserver(marquer).observe(groupe);
        groupe.addEventListener('scroll', marquer, { passive: true });
        marquer();
        section.addEventListener('click', (e) => {
            if (!e.target.closest('.materials-loupe-nom, .materials-loupe-fleche') || !groupe.hasAttribute('data-deborde')) return;
            const b = noms[courante], r = b.getBoundingClientRect(), q = groupe.getBoundingClientRect();
            const ecart = r.left < q.left + 28 ? r.left - q.left - 28 : r.right > q.right - 28 ? r.right - q.right + 28 : 0;
            if (ecart) groupe.scrollBy({ left: ecart, behavior: reduit.matches ? 'auto' : 'smooth' });
        });
    }

    if (carre) {
        // un seul déplacement par image : les mouvements du pointeur s'accumulent, appliqués au prochain rafraîchissement
        let demande = null;
        const appliquer = () => { attente = 0; if (demande) { cx = demande.x; cy = demande.y; demande = null; poser(); } };
        const viser = (x, y) => { demande = { x, y }; if (!attente) attente = requestAnimationFrame(appliquer); };
        let prise = null;
        section.addEventListener('pointerdown', (e) => {
            const cadre = e.target.closest('.materials-loupe-cadre');
            if (!cadre || !vue || !vue.contains(cadre) || e.button > 0) return;
            touche = true; arreterGlisse();
            const r = cadre.getBoundingClientRect();
            const surCarre = Boolean(e.target.closest('.materials-loupe-carre'));
            // sur le carré, il se tire sans sauter (écart gardé) ; ailleurs, il vient sous le pointeur
            prise = { id: e.pointerId, r, type: e.pointerType, dx: surCarre ? e.clientX - r.left - cx * r.width : 0,
                dy: surCarre ? e.clientY - r.top - cy * r.height : 0, x0: e.clientX, y0: e.clientY, bouge: surCarre || e.pointerType === 'mouse' };
            if (prise.bouge) {
                cadre.setPointerCapture?.(e.pointerId);
                carre.classList.add('est-pris');
                viser((e.clientX - r.left - prise.dx) / r.width, (e.clientY - r.top - prise.dy) / r.height);
            }
        });
        section.addEventListener('pointermove', (e) => {
            if (prise && e.pointerId === prise.id) {
                if (!prise.bouge && Math.abs(e.clientX - prise.x0) > 6) prise.bouge = true;
                if (prise.bouge) viser((e.clientX - prise.r.left - prise.dx) / prise.r.width, (e.clientY - prise.r.top - prise.dy) / prise.r.height);
                return;
            }
            // à la souris, le carré suit le pointeur sur la photo sans clic
            if (e.pointerType !== 'mouse' || !vue) return;
            const cadre = e.target.closest('.materials-loupe-cadre');
            if (!cadre || !vue.contains(cadre)) return;
            touche = true; arreterGlisse();
            const r = cadre.getBoundingClientRect();
            viser((e.clientX - r.left) / r.width, (e.clientY - r.top) / r.height);
        });
        const lacher = (e) => {
            if (!prise || e.pointerId !== prise.id) return;
            // un toucher bref sur la photo y pose le carré
            if (e.type === 'pointerup' && !prise.bouge) viser((e.clientX - prise.r.left) / prise.r.width, (e.clientY - prise.r.top) / prise.r.height);
            prise = null;
            carre.classList.remove('est-pris');
        };
        section.addEventListener('pointerup', lacher);
        section.addEventListener('pointercancel', lacher);

        carre.addEventListener('keydown', (e) => {
            const pas = e.shiftKey ? 0.14 : 0.04;
            const dep = { ArrowLeft: [-pas, 0], ArrowRight: [pas, 0], ArrowUp: [0, -pas], ArrowDown: [0, pas] }[e.key];
            if (dep) { cx += dep[0]; cy += dep[1]; }
            else if (e.key === 'Home') cx = 0;
            else if (e.key === 'End') cx = 1;
            else return;
            e.preventDefault();
            touche = true; arreterGlisse();
            poser();
        });

        // la photo et la fenêtre du détail se mesurent de nouveau à chaque changement de taille (chargement, largeur, police)
        if ('ResizeObserver' in window) {
            const ro = new ResizeObserver(() => { if (vue) { mesurer(); poser(); } });
            section.querySelectorAll('.materials-loupe-cadre, .materials-loupe-fenetre').forEach((el) => ro.observe(el));
        }
    }

    section.classList.add('is-pret');
    montrer(0);

    // un seul geste d'invite à l'arrivée : le carré glisse jusqu'à sa place
    if (carre && vue && !reduit.matches && 'IntersectionObserver' in window) {
        const obs = new IntersectionObserver((entrees) => {
            if (!entrees[0].isIntersecting) return;
            obs.disconnect();
            if (touche || !vue) return;
            const x1 = cx, y1 = cy, x0 = 0.06, y0 = 0.62, t0 = performance.now();
            const pas = (t) => {
                const p = Math.min(1, (t - t0) / 1100), q = 1 - Math.pow(1 - p, 4);
                cx = x0 + (x1 - x0) * q; cy = y0 + (y1 - y0) * q; poser();
                glisse = p < 1 ? requestAnimationFrame(pas) : 0;
            };
            glisse = requestAnimationFrame(pas);
        }, { threshold: 0.35 });
        obs.observe(vue);
    }
}
