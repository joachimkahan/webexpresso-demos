/**
 * contact/validation.js : validation et antispam du formulaire (fonctions pures, sans réseau).
 * Les clés de `erreurs` sont les identifiants des champs du formulaire.
 */

const EMAIL = /^[a-zA-Z0-9.!#$%&'*+/=?^_`{|}~-]+@[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?(?:\.[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?)+$/;
const TELEPHONE = /^[+\d][\d\s().-]{5,29}$/;

/**
 * @param {{ name: string, email: string, phone?: string, _phoneRequired?: boolean, service: string, message: string, _honeypot?: string }} d
 * @returns {{ valide: boolean, spam: boolean, erreurs: Record<string, string> }}
 */
export function valider(d) {
    if (!d || typeof d !== 'object') return { valide: false, spam: false, erreurs: { form: 'Données invalides.' } };
    // Piège à robots : un champ caché que seul un programme remplit
    if (d._honeypot && String(d._honeypot).trim()) return { valide: false, spam: true, erreurs: { _honeypot: 'Spam détecté.' } };

    const erreurs = {};
    const nom = String(d.name ?? '').trim();
    if (!nom) erreurs.name = 'Veuillez renseigner votre nom complet.';
    else if (nom.length < 2) erreurs.name = 'Le nom doit comporter au moins 2 caractères.';
    else if (nom.length > 100) erreurs.name = 'Le nom ne peut pas dépasser 100 caractères.';

    const courriel = String(d.email ?? '').trim();
    if (!courriel) erreurs.email = 'Veuillez renseigner votre adresse email.';
    else if (!EMAIL.test(courriel)) erreurs.email = 'Veuillez saisir une adresse email valide (ex : contact@example.com).';

    const tel = String(d.phone ?? '').trim();
    if (d._phoneRequired && !tel) erreurs.phone = 'Veuillez renseigner votre numéro de téléphone.';
    else if (tel && (tel.length > 30 || !TELEPHONE.test(tel) || tel.replace(/\D/g, '').length < 6)) {
        erreurs.phone = 'Veuillez saisir un numéro de téléphone valide.';
    }

    if (!String(d.service ?? '').trim()) erreurs.service = 'Veuillez faire un choix dans la liste.';

    const message = String(d.message ?? '').trim();
    if (!message) erreurs.message = 'Veuillez écrire votre message ou votre question.';
    else if (message.length < 5) erreurs.message = 'Votre message doit comporter au moins 5 caractères.';
    else if (message.length > 3000) erreurs.message = 'Votre message ne peut pas dépasser 3 000 caractères.';

    return { valide: Object.keys(erreurs).length === 0, spam: false, erreurs };
}
