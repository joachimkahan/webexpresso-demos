/* Avant / après, version hublot (LOT-150) : le trait suit le glisser (souris, doigt, stylet) et le curseur natif (clavier, lecteur d'écran) ;
   --pos (0 à 100) est posée sur le disque. Une réalisation à la fois : le bouton « + » passe à la suivante. Au premier affichage, le trait glisse
   de 92 à 50 une seule fois (sauf mouvement réduit). --n (longueur du mot géant) est posée sur la réalisation pour en régler la taille. */
export function init(section) {
    const oeuvres = [...section.querySelectorAll('.before-after-hublot-oeuvre')];
    if (!oeuvres.length) return;
    const reduit = matchMedia('(prefers-reduced-motion: reduce)');
    let courante = Math.max(0, oeuvres.findIndex((o) => o.classList.contains('est-active')));
    let balayage = false;

    function poser(oeuvre, valeur) {
        const v = Math.max(0, Math.min(100, valeur));
        const curseur = oeuvre.querySelector('.before-after-hublot-curseur');
        oeuvre.querySelector('.before-after-hublot-disque').style.setProperty('--pos', String(v));
        curseur.value = String(Math.round(v));
        curseur.setAttribute('aria-valuetext', (curseur.dataset.valeur || '{pct} %').replace('{pct}', String(Math.round(100 - v))));
    }

    oeuvres.forEach((oeuvre) => {
        const disque = oeuvre.querySelector('.before-after-hublot-disque');
        const curseur = oeuvre.querySelector('.before-after-hublot-curseur');
        const mot = Number(oeuvre.dataset.n) || 0;
        if (mot) oeuvre.style.setProperty('--n', String(Math.min(Math.max(mot, 4), 14)));
        let glisse = false;
        const place = (e) => { const b = disque.getBoundingClientRect(); poser(oeuvre, ((e.clientX - b.left) / b.width) * 100); };
        poser(oeuvre, 50);
        curseur.addEventListener('input', () => { balayage = true; poser(oeuvre, Number(curseur.value)); });
        disque.addEventListener('pointerdown', (e) => { glisse = true; balayage = true; disque.setPointerCapture?.(e.pointerId); place(e); });
        disque.addEventListener('pointermove', (e) => { if (glisse) place(e); });
        disque.addEventListener('pointerup', () => { glisse = false; });
        disque.addEventListener('pointercancel', () => { glisse = false; });
        const suivant = oeuvre.querySelector('.before-after-hublot-plus');
        if (suivant) suivant.addEventListener('click', () => montrer(courante + 1, true));
    });

    function montrer(i, anime) {
        oeuvres.forEach((o) => {
            o.classList.remove('est-active');
            const t = o.querySelector('.before-after-hublot-titre');
            if (t && t.tagName === 'P') t.removeAttribute('role');
        });
        courante = (i + oeuvres.length) % oeuvres.length;
        const o = oeuvres[courante];
        o.classList.add('est-active');
        const t = o.querySelector('.before-after-hublot-titre');
        if (t && t.tagName === 'P') { t.setAttribute('role', 'heading'); t.setAttribute('aria-level', '2'); }
        if (anime) {
            if (!reduit.matches) o.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 260, easing: 'cubic-bezier(0.23, 1, 0.32, 1)' });
            const b = o.querySelector('.before-after-hublot-plus');
            if (b) b.focus({ preventScroll: true });
        }
    }

    section.classList.add('is-pret');
    montrer(courante, false);

    if (!reduit.matches && 'IntersectionObserver' in window) {
        const obs = new IntersectionObserver((entrees) => {
            if (!entrees[0].isIntersecting) return;
            obs.disconnect();
            if (balayage) return;
            const o = oeuvres[courante];
            const t0 = performance.now();
            (function pas(t) {
                if (balayage) return;
                const k = Math.min(1, (t - t0) / 1000);
                poser(o, 92 - 42 * (1 - Math.pow(1 - k, 3)));
                if (k < 1) requestAnimationFrame(pas);
            })(t0);
        }, { threshold: 0.6 });
        obs.observe(oeuvres[courante]);
    }
}
