/**
 * main.js : point d'entrée du site public (module ES, chargé par <script type="module">).
 * La page est générée : ces modules n'y posent que les comportements. Le rendu côté navigateur n'existe
 * que pour la formule Autonome, dont la page générée charge elle-même le point d'entrée : ce fichier n'y touche pas.
 * Les modules d'une section absente de la page ne sont pas téléchargés : comparateur, onglets et formulaire sont importés
 * à la demande, sans étape de compilation (budget de construction, D-29, LOT-79).
 */
import { initActions } from './actions.js';
import { initDialogs } from './dialogs.js';
import { initLegal } from './legal.js';
import { initNav } from './nav.js';
import { initReveal } from './reveal.js';
import { initDefilementDoux } from './smooth-scroll.js';

/** Modules de section pas encore démarrés : chacun l'est aussi, après la page, à un moment calme (miseEnRouteAuCalme). */
const auCalme = [];

/** Charge un module de section quand la première section concernée approche de l'écran (une hauteur d'écran avant), ou
 * quand l'un de ses éléments prend le focus : le chargement de la page ne télécharge que ce qui sert au premier écran. */
function quandProche(selecteur, charger) {
    const elements = [...document.querySelectorAll(selecteur)];
    if (!elements.length) return;
    let fait = false;
    const une = () => {
        if (fait) return;
        fait = true;
        observateur?.disconnect();
        charger();
    };
    const observateur = 'IntersectionObserver' in window
        ? new IntersectionObserver((entrees) => entrees.some((e) => e.isIntersecting) && une(), { rootMargin: '100% 0px' })
        : null;
    if (!observateur) {
        une();
        return;
    }
    auCalme.push(une);
    elements.forEach((el) => {
        observateur.observe(el);
        el.addEventListener('focusin', une, { once: true });
    });
}

/** Scène du site (signature LOT-99, scènes complémentaires LOT-125) : sa feuille et son module, déclarés inertes dans un <template>
 * (rien n'est téléchargé avec la page), sont insérés au moment voulu, la feuille d'abord, le module une fois la feuille arrivée.
 * Fichiers à part, servis par le site : la politique de sécurité n'a pas à changer. S'ils manquent ou échouent, le contenu de
 * secours reste en place et le reste de la page n'est pas touché. */
function chargerModele(modele, enEchec) {
    if (!modele || (modele.hasAttribute('data-scene-3d') && (appareilModeste() || !webglDisponible()))) return false;
    if (modele.hasAttribute('data-scene-calques') && (navigator.connection?.saveData || !webglDisponible())) return false; // D-591
    const declares = modele.content;
    const lancer = () => declares.querySelectorAll('script[src]').forEach((s) => {
        const module = document.createElement('script');
        module.type = 'module';
        module.src = s.getAttribute('src');
        if (enEchec) module.addEventListener('error', enEchec, { once: true });
        document.body.append(module);
    });
    const feuille = declares.querySelector('link[rel="stylesheet"]');
    if (!feuille) {
        lancer();
        return true;
    }
    const lien = document.createElement('link');
    lien.rel = 'stylesheet';
    lien.href = feuille.getAttribute('href');
    lien.addEventListener('load', lancer, { once: true });
    lien.addEventListener('error', lancer, { once: true });
    document.head.append(lien);
    return true;
}

/** Appareil modeste (LOT-127, D-295) : économie de données demandée, peu de mémoire ou peu de cœurs. Une scène 3D n'y démarre
 * pas : l'image de secours reste (une scène 2D, plus légère, se charge). Une scène en calques (D-591) y démarre et se dessine moins
 * finement ; elle reste à l'image de secours sans WebGL 2 ou quand le visiteur demande d'économiser ses données. */
function appareilModeste() {
    const n = navigator;
    return Boolean(n.connection && n.connection.saveData) || (n.deviceMemory || 8) < 4 || (n.hardwareConcurrency || 8) <= 2;
}

/** WebGL 2 absent (LOT-132, D-304) : three.js n'a rien à faire ici, on ne le télécharge pas et le secours reste. Le contexte d'essai
 * est rendu aussitôt : un navigateur en limite le nombre. */
function webglDisponible() {
    const contexte = document.createElement('canvas').getContext('webgl2');
    contexte?.getExtension('WEBGL_lose_context')?.loseContext();
    return Boolean(contexte);
}

/** Signature : chargée au premier moment calme après la page (D-513, comme la scène d'accueil, D-305), ou plus tôt si son bloc
 * approche ou prend le focus : montée pendant le défilement, elle coûtait la plus longue image de la page (LOT-163, B2).
 * Cadran attendu (LOT-163) : la fiche prend aussitôt la forme qu'elle aura avec le cadran (étape en cours marquée,
 * signature-piece.css) ; toutes les étapes restant écrites (D-507), la signature prête plus tard ne change pas la hauteur. */
let signatureLancee = false;
function chargerSignature() {
    if (signatureLancee) return;
    signatureLancee = true;
    const section = document.querySelector('[data-section="signaturePiece"]');
    if (section?.dataset.commande) { // cases d'un paysage (D-562) : si la scène ne démarre pas, la liste des étapes reprend leur place
        const bloc = section.querySelector('[data-piece]');
        const secours = () => { if (bloc.dataset.signature !== 'prete') bloc.dataset.signature = 'secours'; };
        window.addEventListener('error', (e) => { if (e.filename?.includes('/signature/')) secours(); });
        if (!chargerModele(section.querySelector('template[data-piece-chargement]'), secours)) secours();
        return;
    }
    if (chargerModele(section?.querySelector('template[data-piece-chargement]')) && section.querySelector('[data-piece-etapes]')) {
        section.setAttribute('data-cadran-attendu', '');
    }
}

/** Bandeau défilant (LOT-96, critère WCAG de mise en pause) et dérive de la photo du Comptoir, du Panneau, de la Fenêtre, du Grand Nom et des Colonnes (LOT-139) : le bouton arrête et
 * relance le mouvement ; le focus dans la zone l'arrête aussi (CSS : :focus-within) ; hors de l'écran il est mis en pause, ce qui
 * économise des images. Le CSS lit data-pause et data-hors-ecran. Écrit ici et non dans un module à part : une requête de plus au
 * chargement coûtait 300 ms de LCP. */
document.querySelectorAll('.ticker-zone, .hero-comptoir, .hero-panneau, .hero-fenetre, .hero-grand-nom, .hero-colonnes').forEach((zone) => {
    const bouton = zone.querySelector('.ticker-pause, .hero-pause');
    if (bouton) {
        bouton.hidden = false;
        bouton.addEventListener('click', () => {
            const enPause = zone.toggleAttribute('data-pause');
            bouton.setAttribute('aria-pressed', String(enPause));
            bouton.setAttribute('aria-label', (enPause ? bouton.dataset.libelleReprise : bouton.dataset.libellePause) || '');
        });
    }
    if ('IntersectionObserver' in window) {
        new IntersectionObserver((entrees) => entrees.forEach((e) => zone.toggleAttribute('data-hors-ecran', !e.isIntersecting))).observe(zone);
    }
});

// Les modules ont démarré : la page peut garder la classe js (sinon, le délai de secours de la page la retire)
document.documentElement.dataset.pret = '1';

// Mouvement réduit demandé par le visiteur, ou axe « aucun » de la carte de direction (data-mouvement, LOT-94) : rien ne bouge
const reduit = window.matchMedia('(prefers-reduced-motion: reduce)').matches || document.documentElement.dataset.mouvement === 'aucun';

// rendu différé des sections (layout.css) levé une image après le chargement (le LCP est déjà peint), ou tout de suite si l'adresse
// vise une ancre. Au repos (jusqu'à 3 s), un défilement rapide pouvait arriver avant : une section aurait pris sa vraie hauteur sous
// les yeux du visiteur (LOT-163). Levé en haut de page, il ne change que des sections hors de l'écran : rien de visible ne bouge.
// Prises en main qui raccourcissent fortement leur bloc (sans script, tout s'écrit à la suite ; avec, une seule pièce ou une seule
// comparaison à la fois) : faites ici, en haut de page, et non à l'approche : sur réseau lent le module arrivait quand le visiteur
// regardait déjà la liste (LOT-163 : CLS de 0,20 à 0,29 à 390 px, galerie en séries de test_22, avant/après annoté de test_24).
const PRISES_LOURDES = [
    ['[data-galerie="series"]', () => import('./galerie.js').then((m) => m.initGaleries())],
    ['[data-comparaison="annotations"]', () => import('./comparaisons.js').then((m) => m.initComparaisons())],
];
const toutRendre = () => {
    document.documentElement.classList.add('rendu-complet');
    PRISES_LOURDES.forEach(([selecteur, prendre]) => document.querySelector(selecteur) && prendre());
};
const apresPeinture = () => requestAnimationFrame(() => setTimeout(toutRendre, 0));
if (location.hash) toutRendre();
else if (document.readyState === 'complete') apresPeinture();
else window.addEventListener('load', apresPeinture, { once: true });

initActions();
initNav();
initReveal(reduit);
initDialogs();
if (document.querySelector('form.contact-form')) import('./contact/form.js').then((m) => m.initContact());
quandProche('[data-contact]', () => import('./contacts.js').then((m) => m.initContacts()));
quandProche('footer[data-pied]', () => import('./pieds.js').then((m) => m.initPieds()));
quandProche('[data-section="beforeAfter"]:not([data-comparaison])', () => import('./before-after.js').then((m) => m.initBeforeAfter()));
quandProche('.looks-tabs', () => import('./tabs.js').then((m) => m.initTabs()));
quandProche('[data-scene]', () => import('./liste-scene.js').then((m) => m.initScenes()));
quandProche('[data-rail]', () => import('./rail.js').then((m) => m.initRails()));
quandProche('[data-frise]', () => import('./frise.js').then((m) => m.initFrises()));
quandProche('[data-galerie]', () => import('./galerie.js').then((m) => m.initGaleries()));
quandProche('[data-prestations]', () => import('./prestations.js').then((m) => m.initPrestations()));
quandProche('[data-comparaison]', () => import('./comparaisons.js').then((m) => m.initComparaisons()));
quandProche('[data-partenaires]', () => import('./partenaires.js').then((m) => m.initPartenaires()));
quandProche('[data-matieres]', () => import('./matieres.js').then((m) => m.initMatieres()));
quandProche('[data-pieces]', () => import('./pieces.js').then((m) => m.initPieces()));
quandProche('[data-section="documents"]:not([data-pieces])', () => import('./documents.js').then((m) => m.initDocuments()));
quandProche('[data-questions]', () => import('./questions.js').then((m) => m.initQuestions()));
quandProche('[data-infos]', () => import('./infos.js').then((m) => m.initInfos()));
quandProche('[data-horaires]', () => import('./horaires.js').then((m) => m.initHoraires()));
quandProche('[data-action="copier"]', () => import('./copier.js').then((m) => m.initCopier()));
quandProche('[data-section="signaturePiece"]', chargerSignature);
if (document.querySelector('[data-section="signaturePiece"]')) {
    const signatureAuCalme = () => setTimeout(() => ('requestIdleCallback' in window
        ? requestIdleCallback(chargerSignature, { timeout: 3000 }) : chargerSignature()), 1000);
    if (document.readyState === 'complete') signatureAuCalme();
    else window.addEventListener('load', signatureAuCalme, { once: true });
}
quandProche('.section-cartel:not([data-commande]) [data-piece-etapes]', () => import('./piece-cadran.js').then((m) => m.initCadran()));
quandProche('[data-commande] .piece-cases', () => import('./piece-cases.js').then((m) => m.initCases()));
// pastille de la barre du téléphone (LOT-142) : cachée tant que le haut de page occupe le haut de l'écran, dès que le contact ou le
// pied de page paraît (jamais deux fois la même action à l'écran), devant un bandeau ou une scène 3D, et pendant la descente (elle couvrait
// le texte qu'on lit) : elle revient dès qu'on remonte de quelques lignes. Sans IntersectionObserver, elle reste visible
const pastille = document.querySelector('.action-bar-mobile[data-variant="pastille"]');
if (pastille && 'IntersectionObserver' in window) {
    const presents = new Set();
    let descend = true;
    let repere = window.scrollY;
    const poser = () => pastille.toggleAttribute('data-cachee', descend || presents.size > 0);
    const suivre = (cibles, marge) => {
        const observateur = new IntersectionObserver((entrees) => {
            entrees.forEach((e) => (e.isIntersecting ? presents.add(e.target) : presents.delete(e.target)));
            poser();
        }, { rootMargin: marge });
        cibles.filter(Boolean).forEach((c) => observateur.observe(c));
    };
    pastille.setAttribute('data-cachee', '');
    suivre([document.querySelector('main > :first-child')], '0px 0px -50% 0px');
    suivre([...document.querySelectorAll('[data-section="contact"]'), document.querySelector('body > footer')], '0px');
    suivre([...document.querySelectorAll('[data-section="banner"], [data-section="signaturePiece"], [data-section="scenePiece"]')], '-35% 0px -35% 0px');
    window.addEventListener('scroll', () => {
        const ecart = window.scrollY - repere;
        if (descend ? ecart > 0 : ecart < 0) repere = window.scrollY; // le geste continue dans le même sens : le repère suit
        else if (Math.abs(ecart) > 24) {
            descend = !descend;
            repere = window.scrollY;
            poser();
        }
    }, { passive: true });
}
// réserve du bas de page égale à la hauteur réelle de la barre (LOT-142, relecture d'Antigravity) : un texte long la fait monter
// au-delà de la réserve fixe du CSS, qui reste la valeur sans JavaScript ; la pastille flotte et ne réserve rien
const barre = document.querySelector('.action-bar-mobile:not([data-variant="pastille"])');
if (barre && 'ResizeObserver' in window) {
    new ResizeObserver(() => {
        document.body.style.setProperty('--barre-action-reelle', `${barre.offsetHeight}px`);
    }).observe(barre);
}
// scènes complémentaires (LOT-125) : chacune à l'approche de sa section
document.querySelectorAll('[data-section="scenePiece"][id]').forEach((section) => quandProche(`#${CSS.escape(section.id)}`,
    () => chargerModele(section.querySelector('template[data-piece-chargement]'))));
// scène d'accueil (LOT-125) : la photo du haut de page s'affiche d'abord ; le module vient après la page, au premier moment calme
const accueil = document.querySelector('template[data-scene-chargement]');
if (accueil) {
    const lancerAccueil = () => setTimeout(() => ('requestIdleCallback' in window
        ? requestIdleCallback(() => chargerModele(accueil), { timeout: 3000 }) : chargerModele(accueil)), 1000); // D-305
    if (document.readyState === 'complete') lancerAccueil();
    else window.addEventListener('load', lancerAccueil, { once: true });
}
// Mise en route au calme (LOT-163 B2, D-541) : les modules de section sont aussi démarrés après la page, un par moment calme (dans
// l'ordre où ils sont déclarés), sans attendre leur approche. Démarré à l'approche pendant un défilement rapide, un module tombait dans le
// geste : son installation (style recalculé sur tout le bloc, mise en page forcée) faisait une longue image de 50 à 80 ms au
// téléphone lent. L'approche et le focus restent des déclencheurs plus précoces ; un module déjà lancé n'est pas relancé.
const miseEnRouteAuCalme = () => {
    const suivant = () => {
        const une = auCalme.shift();
        if (!une) return;
        une();
        requestIdleCallback(suivant, { timeout: 2000 });
    };
    setTimeout(() => requestIdleCallback(suivant, { timeout: 3000 }), 1000);
};
if ('requestIdleCallback' in window) {
    if (document.readyState === 'complete') miseEnRouteAuCalme();
    else window.addEventListener('load', miseEnRouteAuCalme, { once: true });
}
initLegal();
// défilement doux : seulement pour une souris ou un pavé tactile (pointeur fin), jamais au doigt (D-30)
if (!reduit && window.matchMedia('(hover: hover) and (pointer: fine)').matches) initDefilementDoux();
