/**
 * contact/bon-de-commande.js : version « bon-de-commande » du bloc contact (LOT-153).
 * Un seul geste (la validation et l'envoi restent à contact/form.js) : le tampon « Reçu » reçoit la date du jour
 * (sans JavaScript, il s'affiche sans date).
 */
export function init(section) {
    const tampon = section.querySelector('[data-bon-date]');
    if (tampon) {
        const langue = document.documentElement.lang || 'fr';
        const date = () => {
            tampon.textContent = new Date().toLocaleDateString(langue, { day: '2-digit', month: 'short', year: 'numeric' }).toUpperCase();
        };
        date();
        window.addEventListener('hashchange', date);
    }
}
