/* Partenaires, version grille (LOT-150) : une seule case inversée à la fois (clic ou toucher, aria-pressed) ; le survol et le focus
   clavier se règlent en CSS. Les logos passent en monochrome (masque à la couleur du texte, donc du thème) seulement s'ils ont de
   la transparence et sont lisibles par le script ; sinon l'image d'origine reste. Sans JavaScript, tout reste lisible. */
export function init(section) {
    section.classList.add('is-pret');
    const cases = [...section.querySelectorAll('.partners-grille-case')];
    cases.forEach((c) => c.querySelector('[data-base]')?.setAttribute('aria-hidden', 'true'));

    function regler(c, actif) {
        c.setAttribute('aria-pressed', actif ? 'true' : 'false');
    }
    cases.forEach((c) => c.addEventListener('click', () => {
        const actif = c.getAttribute('aria-pressed') !== 'true';
        cases.forEach((o) => { if (o !== c) regler(o, false); });
        regler(c, actif);
    }));

    // logos monochromes : seulement si l'image a une vraie transparence (sinon le masque donnerait un rectangle plein)
    const verifies = new Map();
    function monochrome(src, w, h) {
        if (!verifies.has(src)) {
            verifies.set(src, new Promise((ok) => {
                const im = new Image();
                im.addEventListener('load', () => {
                    try {
                        const cv = document.createElement('canvas');
                        cv.width = 32; cv.height = Math.max(1, Math.round(32 * (h || im.naturalHeight || 1) / (w || im.naturalWidth || 1)));
                        const cx = cv.getContext('2d', { willReadFrequently: true });
                        cx.drawImage(im, 0, 0, cv.width, cv.height);
                        const px = cx.getImageData(0, 0, cv.width, cv.height).data;
                        let clair = 0;
                        for (let i = 3; i < px.length; i += 4) if (px[i] < 200) clair++;
                        ok(clair > px.length / 4 * 0.1);
                    } catch (e) { ok(false); }
                });
                im.addEventListener('error', () => ok(false));
                im.src = src;
            }));
        }
        return verifies.get(src);
    }
    section.querySelectorAll('img.partners-grille-logo').forEach((img) => {
        const src = img.currentSrc || img.getAttribute('src');
        const w = +img.getAttribute('width'); const h = +img.getAttribute('height');
        if (!src) return;
        monochrome(src, w, h).then((oui) => {
            if (!oui || !img.isConnected) return;
            const s = document.createElement('span');
            s.className = 'partners-grille-mono';
            s.setAttribute('aria-hidden', 'true');
            s.style.setProperty('--logo', `url("${src}")`);
            img.replaceWith(s);
        });
    });
}
