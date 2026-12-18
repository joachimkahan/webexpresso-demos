/**
 * contact/lettre.js : version « lettre » du bloc contact (LOT-153). Deux gestes, rien d'indispensable :
 * - la signature sous la lettre recopie le nom saisi (zone aria-hidden, vide tant que rien n'est saisi) ;
 * - choisir une date coche « une date précise », et la date s'estompe quand une autre réponse est cochée.
 * La validation, les erreurs et le double envoi restent à contact/form.js ; sans ce module, la lettre se remplit et s'envoie.
 */
export function init(section) {
    const form = section.querySelector('form.contact-form');
    if (!form) return;

    const nom = form.querySelector('[name="name"]');
    const signature = form.querySelector('[data-lettre-signature]');
    if (nom && signature) {
        nom.addEventListener('input', () => {
            const texte = nom.value.trim().replace(/\s+/g, ' ');
            signature.textContent = texte;
            signature.hidden = !texte;
        });
    }

    const quand = form.querySelector('[data-lettre-quand]');
    const date = quand?.querySelector('input[type="date"]');
    const bloc = quand?.querySelector('.lettre-quand-date');
    const precise = quand?.querySelector('[data-quand-date]');
    if (!quand || !date || !bloc || !precise) return;

    const repos = () => {
        const coche = quand.querySelector('input[name="quand"]:checked');
        bloc.classList.toggle('est-repos', Boolean(coche) && coche !== precise);
    };
    quand.querySelectorAll('input[name="quand"]').forEach((radio) => radio.addEventListener('change', repos));
    date.addEventListener('change', () => {
        if (!date.value) return;
        precise.checked = true;
        repos();
    });
}
