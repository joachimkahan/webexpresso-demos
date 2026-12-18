/**
 * contact/form.js : formulaire de contact, amélioration d'un formulaire qui fonctionne sans JavaScript.
 * Sans ce module, le navigateur valide les champs (required, type=email) et envoie le formulaire au service ; ce module
 * ajoute des messages annoncés aux lecteurs d'écran, le focus sur le premier champ en défaut et la protection contre
 * le double envoi. Le message « envoyé » est affiché par la page elle-même (:target) au retour du service.
 */
import { valider } from './validation.js';

const CHAMPS = ['name', 'email', 'phone', 'service', 'message'];

function effacerErreurs(form) {
    form.querySelectorAll('.field-error-message').forEach((e) => e.remove());
    form.querySelectorAll('.input-error').forEach((i) => {
        i.classList.remove('input-error');
        i.removeAttribute('aria-invalid');
        i.removeAttribute('aria-describedby');
    });
    const resume = form.querySelector('.form-erreurs');
    if (resume) {
        resume.textContent = '';
        resume.classList.remove('form-status-banner', 'banner-error');
    }
}

function afficherErreur(champ, message) {
    champ.classList.add('input-error');
    champ.setAttribute('aria-invalid', 'true');
    const erreur = document.createElement('span');
    erreur.className = 'field-error-message';
    erreur.id = `erreur-${champ.id}`;
    erreur.textContent = message;
    champ.setAttribute('aria-describedby', erreur.id);
    champ.closest('.form-group')?.appendChild(erreur);
}

/** Résumé dans la région role="alert" : lu en entier par les lecteurs d'écran, une seule fois. */
function resumer(form, etiquettes) {
    const resume = form.querySelector('.form-erreurs');
    if (!resume) return;
    resume.classList.add('form-status-banner', 'banner-error');
    resume.textContent = etiquettes.length === 1
        ? `Le formulaire contient une erreur : ${etiquettes[0]}.`
        : `Le formulaire contient ${etiquettes.length} erreurs : ${etiquettes.join(', ')}.`;
}

function lierFormulaire(form) {
    if (form.dataset.lie) return;
    form.dataset.lie = '1';
    form.noValidate = true; // la validation est faite ici ; sans ce module, le navigateur valide lui-même
    const bouton = form.querySelector('button[type="submit"]');
    let enCours = false;

    form.addEventListener('submit', (evenement) => {
        if (enCours) {
            evenement.preventDefault();
            return;
        }
        effacerErreurs(form);
        const champ = (nom) => form.querySelector(`[name="${nom}"]`);
        const valeur = (nom) => champ(nom)?.value ?? '';
        const tel = champ('phone');
        const donnees = { name: valeur('name'), email: valeur('email'), phone: valeur('phone'),
                          _phoneRequired: Boolean(tel && tel.required), service: valeur('service'), message: valeur('message'),
                          _honeypot: form.querySelector('input[name="_honeypot"]')?.value ?? '' };
        const verdict = valider(donnees);
        if (verdict.valide) {
            enCours = true;
            if (bouton) {
                bouton.setAttribute('aria-disabled', 'true'); // et non disabled, qui retirerait le focus du bouton
                bouton.setAttribute('aria-busy', 'true');
            }
            // Site de démonstration : rien ne part sur Internet, un message poli s'affiche à la place.
            evenement.preventDefault();
            enCours = false;
            if (bouton) { bouton.removeAttribute('aria-disabled'); bouton.removeAttribute('aria-busy'); }
            if (window.WX_DEMO_ENVOI) window.WX_DEMO_ENVOI(form);
            return;
        }
        evenement.preventDefault();
        if (verdict.spam) return; // un robot ne reçoit aucune réponse utile
        const etiquettes = [];
        let premier = null;
        CHAMPS.forEach((nom) => {
            const el = champ(nom);
            if (!el || !verdict.erreurs[nom]) return;
            afficherErreur(el, verdict.erreurs[nom]);
            etiquettes.push(form.querySelector(`label[for="${el.id}"]`)?.textContent.trim().toLowerCase() || nom);
            premier = premier || el;
        });
        resumer(form, etiquettes);
        premier?.focus();
    });
}

export function initContact(racine = document) {
    racine.querySelectorAll('form.contact-form').forEach(lierFormulaire);

    // Retour du service : le message « envoyé » est la cible de l'adresse ; le focus l'y amène pour les lecteurs d'écran
    if (location.hash && location.hash.endsWith('message-envoye')) {
        const cible = document.getElementById(location.hash.slice(1));
        if (cible?.classList.contains('form-retour')) cible.focus({ preventScroll: false });
    }
}
