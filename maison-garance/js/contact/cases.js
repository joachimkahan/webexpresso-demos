/**
 * contact/cases.js : version « cases » du bloc contact. Les grandes cases (radios sans nom de formulaire) écrivent dans le vrai <select name="service">,
 * qui reste le champ validé par form.js. Choisir une case : écrit la valeur, retire l'erreur du champ, pose data-choix sur le formulaire,
 * remplace l'exemple du message (data-exemple de la case) et éclaire la zone de la scène (ou le grand dessin de la prestation).
 * Le choix est gardé par sessionStorage pour le retour après envoi. Sans ce module, la liste déroulante sert et tout reste visible.
 */
const CLE = 'wx-cases-choix';

function garder(valeur) {
    try { sessionStorage.setItem(CLE, valeur); } catch { /* stockage refusé : le retour reste complet sans le dessin */ }
}
function relire() {
    try { return sessionStorage.getItem(CLE) || ''; } catch { return ''; }
}

export function init(section) {
    const form = section.querySelector('.cases-form');
    const select = form?.querySelector('select[name="service"]');
    const radios = form ? [...form.querySelectorAll('.cases-choix input[type="radio"]')] : [];
    const groupe = form?.querySelector('.cases-groupe');
    if (!form || !select || !radios.length || !groupe) return;

    const fieldset = groupe.querySelector('fieldset');
    const message = form.querySelector('textarea[name="message"]');
    const exempleParDefaut = message?.getAttribute('placeholder') ?? '';
    const grand = section.querySelector('[data-cases-grand]');
    const zones = [...(grand?.querySelectorAll('[data-zone]') ?? [])];
    const dessins = [...(grand?.querySelectorAll('[data-pour]') ?? [])];
    const statut = groupe.querySelector('[data-cases-statut]');

    section.classList.add('cases-actif');
    select.closest('.cases-select')?.setAttribute('inert', ''); // la liste reste le champ validé, mais n'est ni atteinte ni lue deux fois

    function retirerErreur() {
        form.querySelectorAll('.cases-select .field-error-message, .cases-groupe .field-error-message').forEach((e) => e.remove());
        select.classList.remove('input-error');
        select.removeAttribute('aria-invalid');
        select.removeAttribute('aria-describedby');
        fieldset.removeAttribute('aria-describedby');
        groupe.classList.remove('a-erreur');
    }

    function poser(radio, { annoncer = true } = {}) {
        const valeur = radio.value;
        select.value = valeur;
        form.dataset.choix = valeur;
        if (grand) {
            grand.dataset.choix = valeur;
            grand.classList.add('a-choix');
        }
        const dessin = radio.dataset.dessin || '';
        zones.forEach((z) => z.classList.toggle('est-choisie', Boolean(dessin) && z.dataset.zone === dessin));
        dessins.forEach((d) => d.classList.toggle('est-choisi', d.dataset.pour === valeur));
        if (message) message.setAttribute('placeholder', radio.dataset.exemple || exempleParDefaut);
        if (annoncer && statut) {
            const mot = radio.closest('label')?.querySelector('.cases-mot')?.textContent.trim() ?? '';
            statut.textContent = (form.dataset.choisi || '{choix}').replace('{choix}', mot);
        }
    }

    radios.forEach((radio) => radio.addEventListener('change', () => {
        if (!radio.checked) return;
        retirerErreur();
        poser(radio);
        select.dispatchEvent(new Event('change', { bubbles: true }));
    }));

    // form.js place le message et le focus sur la liste cachée : ils passent aux cases
    form.addEventListener('submit', () => {
        garder(select.value);
        setTimeout(() => {
            const erreur = form.querySelector('.cases-select .field-error-message');
            if (!erreur) return;
            groupe.appendChild(erreur);
            groupe.classList.add('a-erreur');
            fieldset.setAttribute('aria-describedby', erreur.id);
            const dedans = document.activeElement && form.contains(document.activeElement) && document.activeElement !== document.body;
            if (!dedans) (radios.find((r) => r.checked) || radios[0]).focus();
        }, 0);
    });

    // choix déjà posé (retour arrière du navigateur) ou gardé pour l'état « envoyé »
    const retour = section.querySelector('.cases-retour');
    const apresEnvoi = location.hash.endsWith('message-envoye') && retour;
    const voulue = select.value || (apresEnvoi ? relire() : '');
    const radio = radios.find((r) => r.value === voulue);
    if (radio) {
        radio.checked = true;
        poser(radio, { annoncer: false });
        if (apresEnvoi) {
            const mot = radio.closest('label')?.querySelector('.cases-mot')?.textContent.trim() ?? '';
            const ligne = retour.querySelector('[data-cases-retour-choix]');
            if (ligne && mot) {
                ligne.textContent = (form.dataset.choisi || '{choix}').replace('{choix}', mot);
                ligne.hidden = false;
            }
            const dessinCase = radio.closest('label')?.querySelector('.cases-dessin');
            const boite = retour.querySelector('[data-cases-retour-dessin]');
            if (dessinCase && boite) {
                const copie = dessinCase.cloneNode(true);
                copie.removeAttribute('class');
                boite.replaceChildren(copie);
            }
        }
    }
}
