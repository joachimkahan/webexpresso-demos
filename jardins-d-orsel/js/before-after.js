/**
 * before-after.js : comparateur avant / après.
 * La position est une propriété personnalisée (--pos) posée sur le conteneur ; le CSS en tire le détourage
 * de l'image « après » et la place de la poignée. Les événements pointeur couvrent souris, doigt et stylet,
 * sur le conteneur seulement : aucun écouteur n'est laissé sur le document (C-160).
 * Au clavier et au lecteur d'écran, la commande est le curseur natif <input type="range"> placé sous l'image (LOT-96) :
 * il suit le glisser et le commande, et annonce « 40 % de l'image après visible ».
 */

const MIN = 5;
const MAX = 95;

function lierCurseur(curseur) {
    if (curseur.dataset.lie) return;
    curseur.dataset.lie = '1';
    let minuterie = null;
    let enCours = false;

    const commande = curseur.parentElement.querySelector('.ba-range');
    const poser = (pourcentage) => {
        const p = Math.max(MIN, Math.min(MAX, pourcentage));
        curseur.style.setProperty('--pos', p + '%');
        if (commande) {
            commande.value = String(Math.round(p));
            commande.setAttribute('aria-valuetext', (commande.dataset.valeur || '{pct} %').replace('{pct}', String(Math.round(p))));
        }
    };
    const depuis = (x) => {
        const r = curseur.getBoundingClientRect();
        return ((x - r.left) / r.width) * 100;
    };
    const estomper = () => {
        clearTimeout(minuterie);
        curseur.querySelectorAll('.glow-slider-label').forEach(l => l.classList.remove('faded'));
        minuterie = setTimeout(() => {
            curseur.querySelectorAll('.glow-slider-label').forEach(l => l.classList.add('faded'));
        }, 2000);
    };

    curseur.addEventListener('pointerdown', (e) => {
        enCours = true;
        curseur.setPointerCapture?.(e.pointerId);
        poser(depuis(e.clientX));
        estomper();
        e.preventDefault();
    });
    curseur.addEventListener('pointermove', (e) => { if (enCours) poser(depuis(e.clientX)); });
    const arreter = () => { enCours = false; };
    curseur.addEventListener('pointerup', arreter);
    curseur.addEventListener('pointercancel', arreter);

    if (commande) commande.addEventListener('input', () => poser(Number(commande.value)));

    poser(50);
}

function lierPoints(racine) {
    const navigation = racine.querySelector('.ba-nav');
    if (!navigation || navigation.dataset.lie) return;
    navigation.dataset.lie = '1';
    navigation.addEventListener('click', (e) => {
        const point = e.target.closest('.ba-dot');
        if (!point) return;
        const index = Number(point.dataset.baDot);
        racine.querySelectorAll('.ba-slide').forEach((s, i) => s.classList.toggle('active', i === index));
        navigation.querySelectorAll('.ba-dot').forEach((d, i) => d.classList.toggle('active', i === index));
        const curseur = racine.querySelectorAll('.glow-slider-wrapper')[index];
        curseur?.style.setProperty('--pos', '50%');
        const commande = curseur?.parentElement.querySelector('.ba-range');
        if (commande) {
            commande.value = '50';
            commande.setAttribute('aria-valuetext', (commande.dataset.valeur || '{pct} %').replace('{pct}', '50'));
        }
    });
}

/** Lie les comparateurs d'une zone ; sans danger si elle est appelée plusieurs fois sur la même zone. */
export function initBeforeAfter(racine = document) {
    racine.querySelectorAll('.glow-slider-wrapper').forEach(lierCurseur);
    if (racine.matches?.('[data-section="beforeAfter"]')) lierPoints(racine);
    else racine.querySelectorAll?.('[data-section="beforeAfter"]:not([data-comparaison])').forEach(lierPoints);
}
