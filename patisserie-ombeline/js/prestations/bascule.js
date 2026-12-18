/* Prestations, version bascule (LOT-146) : la bascule à deux choix change tous les prix et toutes les durées.
   Le gabarit écrit chaque valeur pour chaque option (.services-bascule-v[data-choix]) ; ici on ne garde visible que celle du choix
   courant (data-pos), le choix coché prend le fond sombre, et on rejoue une petite montée des chiffres. Flèches du clavier : gérées par les boutons radio natifs. */
export function init(section) {
    const seg = section.querySelector('.services-bascule-seg');
    const radios = seg ? [...seg.querySelectorAll('input[type="radio"]')] : [];
    section.classList.add('is-pret');
    if (!radios.length) return;
    const reduit = matchMedia('(prefers-reduced-motion: reduce)');

    function choisir(valeur, anime) {
        const pos = Math.max(0, radios.findIndex((r) => r.value === valeur));
        seg.dataset.pos = String(pos);
        section.dataset.choix = radios[pos].value;
        radios.forEach((r, i) => { r.checked = i === pos; });
        section.querySelectorAll('.services-bascule-v[data-choix]').forEach((v) => {
            const actif = v.dataset.choix === radios[pos].value;
            v.hidden = !actif;
            if (actif && anime && !reduit.matches) {
                v.classList.remove('est-change');
                void v.offsetWidth;
                v.classList.add('est-change');
            }
        });
    }

    choisir((radios.find((r) => r.checked) || radios[0]).value, false);
    radios.forEach((r) => r.addEventListener('change', () => choisir(r.value, true)));
}
