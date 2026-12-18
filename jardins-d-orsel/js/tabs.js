/**
 * tabs.js : onglets des réalisations (liste d'onglets + panneaux). Souris, doigt et clavier (flèches, Origine, Fin).
 */

function activer(liste, onglet) {
    const panneaux = liste.closest('section')?.querySelector('.looks-panels') || document.getElementById('looks-panels');
    liste.querySelectorAll('.looks-tab').forEach((o) => {
        const actif = o === onglet;
        o.classList.toggle('active', actif);
        o.setAttribute('aria-selected', actif ? 'true' : 'false');
        o.tabIndex = actif ? 0 : -1;
    });
    panneaux?.querySelectorAll('.look-panel').forEach((p) => p.classList.toggle('active', p.dataset.panel === onglet.dataset.tab));
}

function lierListe(liste) {
    if (!liste || liste.dataset.lie) return;
    liste.dataset.lie = '1';
    liste.addEventListener('click', (e) => {
        const onglet = e.target.closest('.looks-tab');
        if (onglet) activer(liste, onglet);
    });
    liste.addEventListener('keydown', (e) => {
        const onglets = [...liste.querySelectorAll('.looks-tab')];
        const i = onglets.indexOf(document.activeElement);
        if (i < 0) return;
        const cible = { ArrowRight: onglets[(i + 1) % onglets.length], ArrowLeft: onglets[(i - 1 + onglets.length) % onglets.length],
                        Home: onglets[0], End: onglets[onglets.length - 1] }[e.key];
        if (!cible) return;
        e.preventDefault();
        cible.focus();
        activer(liste, cible);
    });
}

export function initTabs(racine = document) {
    const listes = racine.querySelectorAll ? [...racine.querySelectorAll('.looks-tabs')] : [];
    if (listes.length) listes.forEach(lierListe);
    else lierListe(document.querySelector('.looks-tabs'));
}
