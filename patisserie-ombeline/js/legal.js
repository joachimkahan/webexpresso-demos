/**
 * legal.js : choix des traceurs (consentement CNIL) et fenêtre juridique à onglets.
 * Le texte des mentions, de la politique de confidentialité et de l'accessibilité est généré dans la page (outils/juridique.py).
 * Le bandeau et la fenêtre des préférences n'existent que si le site déclare des traceurs (legal.trackers) : sans eux, ce module
 * ne gère que la fenêtre juridique. Un traceur déclaré avec une adresse (src) n'est chargé qu'après accord de sa catégorie ; au retrait
 * de l'accord, les cookies qu'il déclare (legal.trackers[].cookies) sont effacés avant le rechargement de la page (J-20).
 * Les liens juridiques du pied mènent à la page fixe mentions-legales.html (lisible sans JavaScript, J-22) : ce module les intercepte
 * pour ouvrir la fenêtre à l'onglet voulu.
 */
import { action } from './actions.js';
import { ilot } from './ilots.js';
import { reprendre, suspendre } from './smooth-scroll.js';

const DUREE_CONSENTEMENT_JOURS = 180; // recommandation CNIL : 6 mois
let consentementSite = { version: '1', traceurs: [] };
let cleStockage = 'wx:site:cookie-consent';
const charges = new Set();

function lire(cle) {
    try { return localStorage.getItem(cle); } catch { return null; }
}

// ── Traceurs ───────────────────────────────────────────────────────────────────────────────────────────
function consentement() {
    try {
        const brut = lire(cleStockage);
        if (!brut) return null;
        const c = JSON.parse(brut);
        const perime = (Date.now() - c.timestamp) / 86400000 > DUREE_CONSENTEMENT_JOURS;
        if (perime || c.version !== consentementSite.version) {
            localStorage.removeItem(cleStockage);
            return null;
        }
        return c;
    } catch {
        return null;
    }
}

function basculer(element, ouvert) {
    if (!element) return;
    if (element.tagName === 'DIALOG') {
        if (ouvert && !element.open) {
            if (typeof element.showModal === 'function') element.showModal();
            else element.setAttribute('open', '');
            suspendre();
        } else if (!ouvert && element.open) {
            element.close();
        }
        return;
    }
    element.classList.toggle('active', ouvert);
    element.setAttribute('aria-hidden', ouvert ? 'false' : 'true');
}

/** Charge les traceurs dont la catégorie est acceptée et qui ont une adresse ; un traceur n'est chargé qu'une fois. */
function chargerTraceurs(choix) {
    consentementSite.traceurs.forEach((t) => {
        if (!choix[t.category] || !t.src || charges.has(t.id)) return;
        charges.add(t.id);
        const script = document.createElement('script');
        script.src = t.src;
        script.async = true;
        if (t.integrity) {
            script.integrity = t.integrity; // SRI : un script modifié chez le fournisseur est refusé
            script.crossOrigin = 'anonymous';
        }
        document.head.appendChild(script);
    });
}

/** Domaines où un cookie du site a pu être déposé : l'hôte et chacun de ses parents d'au moins deux étiquettes (www.a.fr, a.fr). */
function domainesDuSite() {
    const etiquettes = location.hostname.split('.');
    const domaines = [''];
    for (let i = 0; i < etiquettes.length - 1; i += 1) domaines.push(etiquettes.slice(i).join('.'));
    return domaines;
}

/** J-20 : efface les cookies déclarés par les traceurs dont l'accord est retiré ; « _ga_* » couvre un préfixe. */
function effacerCookies(categories) {
    const noms = consentementSite.traceurs.filter((t) => categories.includes(t.category)).flatMap((t) => t.cookies || []);
    if (!noms.length) return;
    const correspond = (nom) => noms.some((m) => (m.endsWith('*') ? nom.startsWith(m.slice(0, -1)) : nom === m));
    const presents = document.cookie.split(';').map((c) => c.split('=')[0].trim()).filter((n) => n && correspond(n));
    presents.forEach((nom) => {
        domainesDuSite().forEach((d) => {
            document.cookie = `${nom}=; Max-Age=0; path=/${d ? `; domain=${d}` : ''}`;
        });
    });
}

function enregistrer(choix) {
    const avant = consentement() || {};
    const donnees = { necessary: true, timestamp: Date.now(), version: consentementSite.version };
    [...new Set(consentementSite.traceurs.map((t) => t.category))].forEach((c) => { donnees[c] = Boolean(choix[c]); });
    try { localStorage.setItem(cleStockage, JSON.stringify(donnees)); } catch { /* stockage refusé : le choix vaut pour la page */ }
    window.dispatchEvent(new CustomEvent('cookieConsentUpdated', { detail: donnees }));
    basculer(document.getElementById('cookie-consent-banner'), false);
    fermerCookies();
    // Un script déjà chargé ne se décharge pas : retirer un accord efface ses cookies déclarés (J-20) et recharge la page, qui repart sans lui
    const retirees = Object.keys(donnees).filter((c) => avant[c] === true && donnees[c] === false);
    if (retirees.length) {
        effacerCookies(retirees);
        location.reload();
    } else chargerTraceurs(donnees);
}

function choixDepuisPage() {
    const choix = {};
    document.querySelectorAll('[data-categorie]').forEach((c) => { choix[c.dataset.categorie] = c.checked; });
    return choix;
}

function toutes(valeur) {
    const choix = {};
    consentementSite.traceurs.forEach((t) => { choix[t.category] = valeur; });
    return choix;
}

function ouvrirCookies() {
    const actuel = consentement() || {};
    document.querySelectorAll('[data-categorie]').forEach((c) => { c.checked = Boolean(actuel[c.dataset.categorie]); });
    basculer(document.getElementById('cookie-settings-modal'), true);
}

function fermerCookies() {
    basculer(document.getElementById('cookie-settings-modal'), false);
}

// ── Fenêtre juridique ──────────────────────────────────────────────────────────────────────────────────
function choisirOnglet(identifiant) {
    const fenetre = document.getElementById('legal-modal');
    if (!fenetre) return;
    fenetre.querySelectorAll('.legal-tab-btn').forEach((b) => {
        const actif = b.dataset.tab === identifiant;
        b.classList.toggle('active', actif);
        b.setAttribute('aria-selected', actif ? 'true' : 'false');
        b.tabIndex = actif ? 0 : -1;
    });
    fenetre.querySelectorAll('.legal-panel').forEach((p) => {
        const actif = p.id === `legal-panel-${identifiant}`;
        p.classList.toggle('active', actif);
        p.setAttribute('aria-hidden', actif ? 'false' : 'true');
    });
}

function ouvrirJuridique(onglet = 'mentions') {
    const fenetre = document.getElementById('legal-modal');
    if (!fenetre) return;
    choisirOnglet(onglet);
    basculer(fenetre, true);
}

function fermerJuridique() {
    basculer(document.getElementById('legal-modal'), false);
}

/** Flèches, Début et Fin dans la liste d'onglets juridiques. */
function naviguerOnglets(e) {
    const onglets = [...e.currentTarget.querySelectorAll('.legal-tab-btn')];
    const i = onglets.indexOf(document.activeElement);
    if (i < 0) return;
    const cible = { ArrowRight: onglets[(i + 1) % onglets.length], ArrowLeft: onglets[(i - 1 + onglets.length) % onglets.length],
                    Home: onglets[0], End: onglets[onglets.length - 1] }[e.key];
    if (!cible) return;
    e.preventDefault();
    cible.focus();
    choisirOnglet(cible.dataset.tab);
}

export function initLegal() {
    document.querySelector('.legal-modal-tabs')?.addEventListener('keydown', naviguerOnglets);
    const donnees = ilot('donnees-site', {});
    consentementSite = Object.assign(consentementSite, donnees.consentement || {});
    cleStockage = `wx:${donnees.projectId || 'site'}:cookie-consent`;

    action('cookies', () => ouvrirCookies());
    action('fermer-cookies', () => fermerCookies());
    action('fermer-juridique', () => fermerJuridique());
    action('cookies-depuis-juridique', () => { fermerJuridique(); ouvrirCookies(); });
    action('onglet-juridique', (el) => choisirOnglet(el.dataset.tab));
    // lien vers la page fixe (J-22) : ouverture de la fenêtre, sauf clic avec Ctrl, Maj ou Cmd (ou si la fenêtre n'existe pas)
    action('juridique', (el, e) => {
        if ((e && (e.ctrlKey || e.metaKey || e.shiftKey)) || !document.getElementById('legal-modal')) return false;
        ouvrirJuridique(el.dataset.legalTab);
        return undefined;
    });
    action('cookies-accepter', () => enregistrer(toutes(true)));
    action('cookies-refuser', () => enregistrer(toutes(false)));
    action('cookies-personnaliser', () => { basculer(document.getElementById('cookie-consent-banner'), false); ouvrirCookies(); });
    action('cookies-enregistrer', () => enregistrer(choixDepuisPage()));

    // Sans traceur déclaré, la page n'a ni bandeau ni préférences : rien à demander, rien à charger
    const banniere = document.getElementById('cookie-consent-banner');
    if (banniere) {
        const choix = consentement();
        if (choix) chargerTraceurs(choix);
        else setTimeout(() => basculer(banniere, true), 800);
    }

    // Fond cliqué ou touche Échap : le navigateur ferme le <dialog> ; on rend la main au défilement doux
    document.querySelectorAll('dialog.cookie-settings-modal, dialog.legal-modal').forEach((dialogue) => {
        dialogue.addEventListener('click', (e) => { if (e.target === dialogue) dialogue.close(); });
        dialogue.addEventListener('close', () => { if (!document.querySelector('dialog[open]')) reprendre(); });
    });
}
