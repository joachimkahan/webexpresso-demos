/**
 * contact/blocs.js : version « blocs » du bloc contact.
 * L'éclairage des blocs est en CSS seul. Ce module ajoute trois gestes (la validation et l'envoi restent à contact/form.js) :
 * - retirer l'erreur d'un champ dès qu'on le corrige (message, .input-error, aria-invalid, aria-describedby) ;
 * - marquer « rempli » les champs de date (CSS ne sait pas qu'une date est vide) ;
 * - réduire le titre si un mot déborde de sa colonne (titres longs, polices larges).
 */
export function init(section) {
    const form = section.querySelector('form.contact-form');

    if (form) {
        const resume = form.querySelector('.form-erreurs');
        const corriger = (champ) => {
            const groupe = champ.closest('.form-group');
            if (!groupe) return;
            groupe.querySelectorAll('.field-error-message').forEach((e) => e.remove());
            champ.classList.remove('input-error');
            champ.removeAttribute('aria-invalid');
            champ.removeAttribute('aria-describedby');
            if (resume && !form.querySelector('.field-error-message')) {
                resume.textContent = '';
                resume.classList.remove('form-status-banner', 'banner-error');
            }
        };
        const marquerDate = (champ) => {
            if (!champ.matches('input[type="date"], input[type="time"], input[type="month"], input[type="week"], input[type="datetime-local"]')) return;
            champ.closest('.form-group')?.toggleAttribute('data-rempli', champ.value !== '');
        };
        const surChamp = (e) => {
            const champ = e.target;
            if (!champ.matches?.('input, select, textarea') || !form.contains(champ)) return;
            marquerDate(champ);
            if (champ.classList.contains('input-error') && (champ.value ?? '').trim() !== '') corriger(champ);
        };
        form.addEventListener('input', surChamp);
        form.addEventListener('change', (e) => {
            surChamp(e);
            if (e.target.classList?.contains('input-error')) corriger(e.target);
        });
        form.querySelectorAll('input').forEach(marquerDate);
    }

    const titre = section.querySelector('.blocs-titre');
    if (titre) {
        const ajuster = () => {
            titre.style.removeProperty('--blocs-echelle');
            const trop = titre.scrollWidth - titre.clientWidth;
            if (trop > 1) titre.style.setProperty('--blocs-echelle', String(Math.max(0.3, (titre.clientWidth / titre.scrollWidth) * 0.96)));
        };
        ajuster();
        document.fonts?.ready.then(ajuster);
        let attente = 0;
        window.addEventListener('resize', () => {
            cancelAnimationFrame(attente);
            attente = requestAnimationFrame(ajuster);
        });
    }
}
