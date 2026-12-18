/**
 * plein-cadre.js : avant / après « plein cadre » (LOT-150). Un chantier à la fois (vignettes), trait qui suit la souris (au doigt : le glisser,
 * le défilement vertical reste libre), curseur natif <input type="range"> pour le clavier. La position passe par --pc-pos posée sur la scène.
 * Sans ce script, tout reste lisible : la feuille ne change la présentation qu'une fois [data-pret] posé sur la section.
 */
export function init(section) {
    const jobs = [...section.querySelectorAll('[data-job]')];
    if (!jobs.length) return;
    const vignettes = [...section.querySelectorAll('[data-vignette]')];
    const live = section.querySelector('[data-live]');
    const reduit = matchMedia('(prefers-reduced-motion: reduce)').matches;
    let courant = 0;
    let raf = 0;
    let glisse = false;

    const scenes = jobs.map((job) => {
        const stage = job.querySelector('[data-stage]');
        return { job, stage, range: stage.querySelector('input[type="range"]'), pos: 50, cible: 50 };
    });

    const peindre = (s) => {
        s.stage.style.setProperty('--pc-pos', s.pos.toFixed(2));
        const v = Math.round(s.pos);
        s.range.value = v;
        s.range.setAttribute('aria-valuetext', (s.range.dataset.valeur || '{pct}').replace('{pct}', String(100 - v)));
    };
    const boucle = () => {
        raf = 0;
        const s = scenes[courant];
        const d = s.cible - s.pos;
        if (reduit || Math.abs(d) < 0.08) { s.pos = s.cible; peindre(s); return; }
        s.pos += d * 0.22;
        peindre(s);
        raf = requestAnimationFrame(boucle);
    };
    const aller = (t) => {
        scenes[courant].cible = Math.max(0, Math.min(100, t));
        if (!raf) raf = requestAnimationFrame(boucle);
    };
    const pct = (s, e) => { const r = s.stage.getBoundingClientRect(); return ((e.clientX - r.left) / r.width) * 100; };

    scenes.forEach((s) => {
        s.stage.addEventListener('pointermove', (e) => { if (e.pointerType === 'mouse' || glisse) aller(pct(s, e)); });
        s.stage.addEventListener('pointerdown', (e) => {
            if (e.pointerType !== 'mouse') { glisse = true; try { s.stage.setPointerCapture(e.pointerId); } catch (_) { /* sans capture */ } }
            aller(pct(s, e));
        });
        const fin = () => { glisse = false; };
        s.stage.addEventListener('pointerup', fin);
        s.stage.addEventListener('pointercancel', fin);
        s.range.addEventListener('input', () => { s.pos = s.cible = Number(s.range.value); peindre(s); });
        peindre(s);
    });

    const montrer = (i, instant) => {
        courant = i;
        jobs.forEach((j, k) => { j.hidden = k !== i; });
        vignettes.forEach((v, k) => v.setAttribute('aria-pressed', k === i ? 'true' : 'false'));
        const copie = jobs[i].querySelector('[data-copie]');
        if (live) live.replaceChildren(...(copie ? [...copie.cloneNode(true).childNodes] : []));
        if (!instant && !reduit) { jobs[i].classList.add('is-entrant'); void jobs[i].offsetWidth; jobs[i].classList.remove('is-entrant'); }
        const s = scenes[i];
        s.pos = s.cible = 50;
        peindre(s);
    };

    section.setAttribute('data-pret', '');
    vignettes.forEach((v, k) => v.addEventListener('click', () => { if (k !== courant) montrer(k); }));
    montrer(0, true);

    /* à l'arrivée à l'écran, le trait revient de côté vers le milieu : une seule fois, au premier regard */
    if (!reduit && 'IntersectionObserver' in window) {
        const s0 = scenes[0];
        s0.pos = 76;
        peindre(s0);
        const io = new IntersectionObserver((en) => {
            if (en[0].isIntersecting) { io.disconnect(); setTimeout(() => { if (!glisse && s0.cible === 50) aller(50); }, 250); }
        }, { threshold: 0.5 });
        io.observe(s0.stage);
    }
}
