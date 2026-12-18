/**
 * contact/etapes.js : version « une question à la fois » du bloc contact. Passe le formulaire en étapes (une seule question à l'écran),
 * affiche les réponses données avec un bouton pour y revenir, et complète le dessin à chaque étape franchie.
 * La validation finale, les erreurs, le double envoi restent à contact/form.js : le <select name="service"> reste le champ envoyé,
 * les cases ne font que l'écrire. Sans ce module, toutes les questions sont affichées l'une sous l'autre et le formulaire s'envoie.
 */
import { valider } from './validation.js';

const NOMS = ['name', 'email', 'phone', 'service', 'message']; // ordre dans lequel form.js place le focus
const SVG = 'http://www.w3.org/2000/svg';

export function init(section) {
    const form = section.querySelector('form.etapes-form');
    const scene = form?.querySelector('[data-etapes-scene]');
    if (!form || !scene) return;
    const etapes = [...scene.querySelectorAll(':scope > .etapes-etape')];
    const total = etapes.length;
    const rail = form.querySelector('[data-etapes-rail]');
    const retour = form.querySelector('[data-etapes-retour]');
    const suivant = form.querySelector('[data-etapes-suivant]');
    const envoi = form.querySelector('button[type="submit"]');
    const select = form.querySelector('select[name="service"]');
    const message = form.querySelector('textarea[name="message"]');
    const reponses = section.querySelector('[data-etapes-reponses]');
    const dessin = section.querySelector('[data-etapes-dessin]');
    const elements = dessin ? [...dessin.querySelectorAll('.element')] : [];
    const radios = [...form.querySelectorAll('[data-etapes-choix] input[type="radio"]')];
    const sansDate = form.querySelector('[data-etapes-sans-date]');
    const date = form.querySelector('[data-etapes-date]');
    const franchies = new Set();
    let courant = 0;

    form.noValidate = true;
    section.classList.add('etapes-actif');

    const numero = (n) => (form.dataset.numero || '').replace('{n}', n).replace('{total}', total);
    const titreDe = (e) => e.querySelector('.etapes-etape-titre');
    const champsDe = (e) => [...e.querySelectorAll('[name]')].filter((c) => NOMS.includes(c.name));
    const etapeDe = (champ) => etapes.findIndex((e) => e.contains(champ));

    // Numéro d'étape lu par les lecteurs d'écran, devant le titre
    etapes.forEach((e, i) => {
        const prefixe = document.createElement('span');
        prefixe.className = 'etapes-libelle';
        prefixe.textContent = `${numero(i + 1)} : `;
        titreDe(e).prepend(prefixe);
    });

    // ---- Erreurs (mêmes gestes que form.js, pour la seule étape affichée) ----
    function effacer(champ) {
        form.querySelector(`#erreur-${CSS.escape(champ.id)}`)?.remove();
        champ.classList.remove('input-error');
        champ.removeAttribute('aria-invalid');
        champ.removeAttribute('aria-describedby');
    }
    function montrer(champ, texte) {
        effacer(champ);
        const erreur = document.createElement('span');
        erreur.className = 'field-error-message';
        erreur.id = `erreur-${champ.id}`;
        erreur.textContent = texte;
        champ.classList.add('input-error');
        champ.setAttribute('aria-invalid', 'true');
        champ.setAttribute('aria-describedby', erreur.id);
        champ.closest('.form-group')?.appendChild(erreur);
    }
    function focaliser(champ) {
        if (champ === select) (radios.find((r) => r.checked) || radios[0] || select).focus();
        else champ.focus();
    }
    function verifier(i) {
        const valeur = (nom) => form.querySelector(`[name="${nom}"]`)?.value ?? '';
        const tel = form.querySelector('[name="phone"]');
        const verdict = valider({ name: valeur('name'), email: valeur('email'), phone: valeur('phone'), _phoneRequired: Boolean(tel?.required),
                                  service: valeur('service'), message: valeur('message'), _honeypot: '' });
        let premier = null;
        champsDe(etapes[i]).forEach((c) => {
            const texte = verdict.erreurs[c.name];
            if (texte) { montrer(c, texte); premier = premier || c; } else effacer(c);
        });
        if (premier) focaliser(premier);
        return !premier;
    }

    // ---- Réponses données, à gauche ----
    function resume(i) {
        const e = etapes[i];
        const nom = e.dataset.etape;
        if (nom === 'service') return select?.value ? select.selectedOptions[0].textContent.trim() : '';
        if (nom === 'message') return message?.value.trim() ?? '';
        if (nom === 'precisions') {
            const parts = [...e.querySelectorAll('input:not([type="checkbox"])')].map((c) => {
                if (c.type === 'date') {
                    if (sansDate?.checked) return form.dataset.sansDate;
                    const d = c.value ? new Date(`${c.value}T12:00:00`) : null;
                    return d && !Number.isNaN(d.getTime()) ? new Intl.DateTimeFormat(document.documentElement.lang || 'fr', { day: 'numeric', month: 'long', year: 'numeric' }).format(d) : '';
                }
                return c.value.trim();
            });
            return parts.filter(Boolean).join(', ');
        }
        return '';
    }
    function majReponses() {
        if (!reponses) return;
        reponses.replaceChildren();
        [...franchies].sort((a, b) => a - b).forEach((i) => {
            const texte = resume(i);
            if (!texte) return;
            const li = document.createElement('li');
            const bouton = document.createElement('button');
            bouton.type = 'button';
            bouton.className = 'etapes-reponse';
            const t = document.createElement('span');
            t.className = 'etapes-reponse-texte';
            t.textContent = texte;
            const m = document.createElement('span');
            m.className = 'etapes-reponse-modif';
            m.textContent = form.dataset.modifier;
            bouton.append(t, m);
            bouton.addEventListener('click', () => aller(i));
            li.appendChild(bouton);
            reponses.appendChild(li);
        });
        reponses.hidden = !reponses.children.length;
    }

    // ---- Dessin : l'élément n s'ajoute quand l'étape n est franchie ; à l'envoi, tout ce qui reste ----
    function majDessin(tout = false) {
        const n = tout ? elements.length : franchies.size;
        elements.forEach((g) => g.classList.toggle('est-faite', Number(g.dataset.element) <= n));
    }

    // ---- Rail ----
    function coche() {
        const svg = document.createElementNS(SVG, 'svg');
        svg.setAttribute('viewBox', '0 0 24 24');
        svg.setAttribute('aria-hidden', 'true');
        const chemin = document.createElementNS(SVG, 'path');
        chemin.setAttribute('d', 'M4.5 12.5l5 5L19.5 6.5');
        svg.appendChild(chemin);
        return svg;
    }
    const pas = etapes.map((e, i) => {
        const li = document.createElement('li');
        const b = document.createElement('button');
        b.type = 'button';
        b.className = 'etapes-pas';
        b.setAttribute('aria-label', `${numero(i + 1)} : ${titreDe(e).textContent.replace(/^.*? : /, '')}`);
        b.addEventListener('click', () => {
            if (i === courant) return;
            for (let k = courant; k < i; k++) {
                if (!verifier(k)) { aller(k, false); return; }
                franchies.add(k);
            }
            aller(i);
        });
        li.appendChild(b);
        rail?.appendChild(li);
        return b;
    });
    function majRail() {
        const maxFaite = franchies.size ? Math.max(...franchies) : -1;
        pas.forEach((b, i) => {
            b.disabled = i > Math.max(courant, maxFaite + 1);
            b.classList.toggle('est-faite', franchies.has(i) && i !== courant);
            b.replaceChildren(franchies.has(i) && i !== courant ? coche() : document.createTextNode(String(i + 1)));
            if (i === courant) b.setAttribute('aria-current', 'step'); else b.removeAttribute('aria-current');
        });
        rail?.style.setProperty('--avance', total > 1 ? courant / (total - 1) : 0);
    }

    // ---- Navigation ----
    function aller(n, focus = true) {
        courant = Math.max(0, Math.min(total - 1, n));
        etapes.forEach((e, i) => {
            e.classList.toggle('est-active', i === courant);
            e.classList.toggle('avant', i < courant);
            e.classList.toggle('apres', i > courant);
            e.inert = i !== courant;
        });
        // les boutons sont dans des enveloppes : la couche interactions du socle impose un display aux <button>, que [hidden] ne bat pas
        retour.closest('.etapes-act').hidden = courant === 0;
        suivant.closest('.etapes-act').hidden = courant === total - 1;
        envoi.closest('.etapes-act').hidden = courant !== total - 1;
        majRail();
        majReponses();
        majDessin();
        if (focus) titreDe(etapes[courant]).focus({ preventScroll: true });
    }
    function continuer() {
        if (!verifier(courant)) return;
        franchies.add(courant);
        aller(courant + 1);
    }
    suivant.addEventListener('click', continuer);
    retour.addEventListener('click', () => aller(courant - 1));
    // Entrée dans un champ : avance (jamais d'envoi avant la dernière étape)
    form.addEventListener('keydown', (ev) => {
        if (ev.key !== 'Enter' || ev.shiftKey || ev.isComposing || courant === total - 1) return;
        if (!ev.target.matches('input')) return;
        ev.preventDefault();
        continuer();
    });

    // ---- Prestation : les cases écrivent dans le <select> ----
    radios.forEach((r) => r.addEventListener('change', () => {
        select.value = r.value;
        select.dispatchEvent(new Event('change', { bubbles: true }));
    }));
    select?.addEventListener('change', () => {
        radios.forEach((r) => { r.checked = r.value === select.value; });
        effacer(select);
        form.dataset.choix = select.value;
        if (message) message.placeholder = select.selectedOptions[0]?.dataset.exemple || message.dataset.defaut || '';
        majReponses();
    });
    sansDate?.addEventListener('change', () => {
        if (date) { date.disabled = sansDate.checked; if (sansDate.checked) date.value = ''; }
        majReponses();
    });
    form.addEventListener('input', (ev) => {
        if (ev.target.classList?.contains('input-error')) effacer(ev.target);
        majReponses();
    });

    // ---- Envoi : form.js valide ; une erreur dans une étape cachée y ramène, un envoi valide complète le dessin ----
    form.addEventListener('submit', (ev) => {
        setTimeout(() => {
            if (!ev.defaultPrevented) {
                etapes.forEach((_, i) => franchies.add(i));
                majDessin(true);
                return;
            }
            const fautifs = NOMS.map((nom) => form.querySelector(`[name="${nom}"][aria-invalid="true"]`)).filter(Boolean);
            const premier = fautifs[0];
            if (!premier || document.activeElement === premier) return;
            aller(etapeDe(premier), false);
            focaliser(premier);
        }, 0);
    });

    // Titre : jamais un mot coupé ; si un mot déborde de sa colonne, le corps se réduit
    const titre = section.querySelector('.etapes-titre');
    if (titre) {
        const ajuster = () => {
            titre.style.removeProperty('--etapes-echelle');
            if (titre.scrollWidth - titre.clientWidth > 1) titre.style.setProperty('--etapes-echelle', String(Math.max(0.3, (titre.clientWidth / titre.scrollWidth) * 0.96)));
        };
        ajuster();
        document.fonts?.ready.then(ajuster);
        let attente = 0;
        window.addEventListener('resize', () => { cancelAnimationFrame(attente); attente = requestAnimationFrame(ajuster); });
    }

    if (rail) rail.hidden = false;
    // Le module arrive à l'approche du bloc : si le visiteur écrit déjà dans une question, on ouvre l'étape où il se trouve
    const ici = etapes.findIndex((e) => e.contains(document.activeElement));
    aller(Math.max(0, ici), false);
}
