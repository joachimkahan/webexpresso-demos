/**
 * horaires.js : « ouvert maintenant » et bande des 14 prochains jours (LOT-90, T2-C134, T2-C135).
 * Lit data-horaires (semaine, fermetures datées, fuseau) et data-ui (libellés) de la carte d'horaires. Tout se calcule dans le
 * fuseau du site (Intl.DateTimeFormat, Europe/Paris) et non dans celui du visiteur ; la mise à jour se fait à chaque minute
 * et au retour sur l'onglet. L'adresse ?maintenant=AAAA-MM-JJThh:mm fixe l'heure du site (démonstrations et essais).
 * Chaque état est écrit en toutes lettres (« ouvert », « fermé », « fermeture exceptionnelle ») ; aucune animation, aucun point pulsant.
 */

const JOURS_COURTS = ['lun.', 'mar.', 'mer.', 'jeu.', 'ven.', 'sam.', 'dim.'];
const PARTS_SEMAINE = { Mon: 0, Tue: 1, Wed: 2, Thu: 3, Fri: 4, Sat: 5, Sun: 6 };

function pad(n) {
    return String(n).padStart(2, '0');
}

/** Heure du site : { date: 'AAAA-MM-JJ', jour: 0 (lundi) à 6, minutes depuis minuit }. */
export function heureDuSite(fuseau, simulee, reference = new Date()) {
    const m = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})$/.exec(simulee || '');
    if (m) {
        const jour = (new Date(Date.UTC(+m[1], +m[2] - 1, +m[3])).getUTCDay() + 6) % 7;
        return { date: `${m[1]}-${m[2]}-${m[3]}`, jour, minutes: +m[4] * 60 + +m[5] };
    }
    const parts = Object.fromEntries(new Intl.DateTimeFormat('en-GB', {
        timeZone: fuseau, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', weekday: 'short', hourCycle: 'h23',
    }).formatToParts(reference).map((p) => [p.type, p.value]));
    return { date: `${parts.year}-${parts.month}-${parts.day}`, jour: PARTS_SEMAINE[parts.weekday], minutes: +parts.hour * 60 + +parts.minute };
}

function utc(iso) {
    const [a, m, j] = iso.split('-').map(Number);
    return new Date(Date.UTC(a, m - 1, j));
}

function ajouter(iso, jours) {
    const d = utc(iso);
    d.setUTCDate(d.getUTCDate() + jours);
    return `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())}`;
}

function jourDeSemaine(iso) {
    return (utc(iso).getUTCDay() + 6) % 7;
}

function enMinutes(hhmm) {
    const [h, m] = hhmm.split(':').map(Number);
    return h * 60 + m;
}

function heure(minutes) {
    const h = Math.floor(minutes / 60), m = minutes % 60;
    return m ? `${h} h ${pad(m)}` : `${h} h`;
}

function dateLongue(iso) {
    return new Intl.DateTimeFormat('fr-FR', { timeZone: 'UTC', weekday: 'long', day: 'numeric', month: 'long' }).format(utc(iso));
}

function modele(texte, valeurs) {
    return Object.entries(valeurs).reduce((t, [cle, v]) => t.replace(`{${cle}}`, v), texte);
}

/** État d'un jour : { genre: 'ouvert' | 'rdv' | 'ferme' | 'fermeture', plages: [[début, fin]] en minutes, jusqua } */
export function etatDuJour(donnees, iso) {
    const fermeture = donnees.fermetures.find((f) => f.du <= iso && iso <= f.au);
    if (fermeture) return { genre: 'fermeture', plages: [], jusqua: fermeture.au };
    const ligne = donnees.semaine.find((l) => l.jours.includes(jourDeSemaine(iso)));
    if (!ligne) return { genre: 'ferme', plages: [] };
    return { genre: ligne.etat, plages: ligne.plages.map(([a, b]) => [enMinutes(a), enMinutes(b)]) };
}

function prochaineOuverture(donnees, depuis) {
    for (let n = 1; n <= 400; n += 1) {
        const iso = ajouter(depuis, n);
        const jour = etatDuJour(donnees, iso);
        if (jour.genre === 'ouvert' && jour.plages.length) return { iso, minutes: jour.plages[0][0] };
    }
    return null;
}

/** Texte d'état à l'instant donné, avec le genre qui le colore (ouvert, ferme, fermeture, rdv). */
export function statut(donnees, ui, maintenant) {
    const jour = etatDuJour(donnees, maintenant.date);
    if (jour.genre === 'fermeture') return { genre: 'fermeture', texte: modele(ui.statutFermeJusqua, { date: dateLongue(jour.jusqua) }) };
    if (jour.genre === 'rdv') return { genre: 'rdv', texte: ui.statutRendezVous };
    const ouverte = jour.plages.find(([a, b]) => a <= maintenant.minutes && maintenant.minutes < b);
    if (ouverte) return { genre: 'ouvert', texte: modele(ui.statutOuvert, { heure: heure(ouverte[1]) }) };
    const plusTard = jour.plages.find(([a]) => a > maintenant.minutes);
    if (plusTard) return { genre: 'ferme', texte: modele(ui.statutOuvreAujourdhui, { heure: heure(plusTard[0]) }) };
    const suite = prochaineOuverture(donnees, maintenant.date);
    return { genre: 'ferme', texte: suite ? modele(ui.statutOuvreLe, { date: dateLongue(suite.iso), heure: heure(suite.minutes) }) : ui.jourFerme };
}

/** Les 14 prochains jours, aujourd'hui compris : { date, libelle, genre, mot }. */
export function bande(donnees, ui, maintenant) {
    const mots = { ouvert: ui.jourOuvert, ferme: ui.jourFerme, fermeture: ui.jourFermeture, rdv: ui.jourRendezVous };
    return Array.from({ length: 14 }, (_, n) => {
        const iso = ajouter(maintenant.date, n);
        const genre = etatDuJour(donnees, iso).genre;
        const libelle = `${JOURS_COURTS[jourDeSemaine(iso)]} ${Number(iso.slice(8))}`;
        return { date: iso, libelle: n === 0 ? `${libelle} (${ui.aujourdhui})` : libelle, genre, mot: mots[genre] };
    });
}

function dessiner(carte, donnees, ui, simulee) {
    const maintenant = heureDuSite(donnees.fuseau, simulee);
    const etat = statut(donnees, ui, maintenant);
    const ligne = carte.querySelector('[data-horaires-statut]');
    if (ligne) {
        ligne.textContent = etat.texte;
        ligne.dataset.etat = etat.genre;
    }
    const bloc = carte.querySelector('[data-horaires-bande]');
    const liste = bloc && bloc.querySelector('.horaires-bande');
    if (!liste) return;
    liste.replaceChildren(...bande(donnees, ui, maintenant).map((jour, n) => {
        const li = document.createElement('li');
        li.dataset.genre = jour.genre;
        if (n === 0) li.setAttribute('data-aujourdhui', '');
        const date = document.createElement('span');
        date.className = 'jour-date';
        date.textContent = jour.libelle;
        const mot = document.createElement('span');
        mot.className = 'jour-etat';
        mot.textContent = jour.mot;
        li.append(date, mot);
        return li;
    }));
    bloc.hidden = false;
}

export function initHoraires(racine = document) {
    racine.querySelectorAll('[data-horaires]').forEach((carte) => {
        if (carte.dataset.lie) return;
        carte.dataset.lie = '1';
        let donnees, ui;
        try {
            donnees = JSON.parse(carte.dataset.horaires);
            ui = JSON.parse(carte.dataset.ui);
        } catch (erreur) {
            return;
        }
        const simulee = new URLSearchParams(window.location.search).get('maintenant');
        const rafraichir = () => dessiner(carte, donnees, ui, simulee);
        rafraichir();
        if (simulee) return; // heure fixée : rien à recalculer
        const minuteSuivante = () => {
            window.setTimeout(() => {
                rafraichir();
                minuteSuivante();
            }, 60000 - (Date.now() % 60000) + 50);
        };
        minuteSuivante();
        document.addEventListener('visibilitychange', () => {
            if (document.visibilityState === 'visible') rafraichir();
        });
    });
}
