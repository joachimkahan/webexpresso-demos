/**
 * infos/vivant.js : horaires vivants (LOT-152, maquette 6). L'état (ouvert, fermé, ouvre dans 40 minutes), la ligne du jour et la
 * semaine en barres se calculent avec js/horaires.js (heure de Paris, fermetures datées, ?maintenant=AAAA-MM-JJThh:mm).
 * Les libellés viennent d'attributs data-* posés par le gabarit ; s'ils manquent, le texte standard de statut() prend le relais.
 * Un lieu secondaire (marché, salon) se dessine en barres hachurées. Mise à jour à la minute ; aucune boucle de mouvement.
 */
import { heureDuSite, etatDuJour, statut } from '../horaires.js';

const NB = ' ';

function iso(a, n) {
    const d = new Date(Date.UTC(+a.slice(0, 4), +a.slice(5, 7) - 1, +a.slice(8, 10) + n));
    return d.toISOString().slice(0, 10);
}
function h(min) {
    const a = Math.floor(min / 60), b = min % 60;
    return `${a}${NB}h${b ? NB + String(b).padStart(2, '0') : ''}`;
}
const plage = (p) => `${h(p[0])}${NB}–${NB}${h(p[1])}`;
const modele = (t, v) => Object.entries(v).reduce((r, [k, x]) => r.replace(`{${k}}`, x), t);
const maj = (s) => s.charAt(0).toUpperCase() + s.slice(1);
const el = (tag, cls, txt) => {
    const e = document.createElement(tag);
    if (cls) e.className = cls;
    if (txt !== undefined) e.textContent = txt;
    return e;
};

/** Mois d'ouverture du lieu (season : start et end, 1 à 12) ; sans saison, ouvert toute l'année. */
function enSaison(lieu, date) {
    const s = lieu.saison;
    if (!s) return true;
    const a = s.start ?? s.from, b = s.end ?? s.to, m = +date.slice(5, 7);
    return a <= b ? m >= a && m <= b : m >= a || m <= b;
}

export function init(section) {
    const racine = section.querySelector('.practical-info-vivant');
    if (!racine) return;
    let donnees, ui;
    try {
        donnees = JSON.parse(racine.dataset.horaires);
        ui = JSON.parse(racine.dataset.ui);
    } catch (e) {
        return;
    }
    const L = (cle) => racine.dataset[cle] || '';
    const lieux = [...racine.querySelectorAll('[data-vivant-lieu]')].map((n) => {
        try { return { nom: n.dataset.nom, ...JSON.parse(n.dataset.lieuHoraires) }; } catch (e) { return null; }
    }).filter(Boolean);
    const q = (s) => racine.querySelector(s);
    const bloc = q('.practical-info-vivant-etat');
    const mot = q('[data-vivant-mot]'), quand = q('[data-vivant-quand]'), jour = q('[data-vivant-jour]'), note = q('[data-vivant-note]');
    const sem = q('[data-vivant-sem]'), legende = q('[data-vivant-legende]'), live = q('[data-vivant-live]');
    const simulee = new URLSearchParams(window.location.search).get('maintenant');
    const lang = document.documentElement.lang || 'fr';
    const duree = (n) => (L('lDuree') ? modele(L('lDuree'), { n }) : `${n}${NB}min`);
    let dernier = '', semaineDu = '';

    const plagesDuJour = (d, date) => {
        const e = etatDuJour(d, date);
        return e.genre === 'ouvert' ? e.plages : [];
    };

    function phrase(now, etat) {
        const jr = etatDuJour(donnees, now.date);
        if (etat.genre === 'ouvert' && L('lFermeDans')) {
            const p = jr.plages.find(([a, b]) => a <= now.minutes && now.minutes < b);
            if (p && p[1] - now.minutes <= 45) return modele(L('lFermeDans'), { duree: duree(p[1] - now.minutes) });
        }
        if (etat.genre === 'ferme' && L('lOuvreDans')) {
            const p = jr.plages.find(([a]) => a > now.minutes);
            if (p && p[0] - now.minutes < 60) return modele(L('lOuvreDans'), { duree: duree(p[0] - now.minutes) });
        }
        return sansEtat(etat);
    }

    /** Le mot géant dit déjà l'état : la phrase garde la suite (« Jusqu'à 19 h », « Ouvre mardi à 9 h »). */
    function sansEtat(etat) {
        if (etat.genre !== 'ouvert' && etat.genre !== 'ferme') return etat.texte;
        const i = etat.texte.indexOf(',');
        return i < 0 ? etat.texte : maj(etat.texte.slice(i + 1).trim());
    }

    function rendreEtat(now) {
        const etat = statut(donnees, ui, now);
        const jr = etatDuJour(donnees, now.date);
        const mots = { ouvert: ui.jourOuvert, ferme: ui.jourFerme, fermeture: ui.jourFerme, rdv: ui.jourRendezVous };
        bloc.dataset.etat = etat.genre;
        mot.textContent = maj(mots[etat.genre] || '');
        quand.textContent = phrase(now, etat);
        const heures = jr.plages.map(plage).join(', ');
        jour.textContent = L('lAujourdhui') ? modele(L('lAujourdhui'), { heures: heures || mots[etat.genre] || '' }) : '';
        const f = donnees.fermetures.find((x) => x.du <= now.date && now.date <= x.au);
        const proche = f || donnees.fermetures.find((x) => x.du > now.date && x.du <= iso(now.date, 7));
        note.textContent = proche && proche.libelle ? `${maj(ui.jourFermeture)} : ${proche.libelle}.` : '';
        if (etat.genre !== dernier) {
            live.textContent = `${mot.textContent}. ${quand.textContent}.`;
            dernier = etat.genre;
        }
    }

    function bornes(jours) {
        let a = 1440, b = 0;
        jours.forEach((j) => j.series.forEach((s) => s.plages.forEach(([x, y]) => { a = Math.min(a, x); b = Math.max(b, y); })));
        if (b <= a) return [480, 1140];
        const deb = Math.floor((a - 15) / 60) * 60, fin = Math.ceil((b + 15) / 60) * 60;
        return fin - deb < 240 ? [deb, deb + 240] : [deb, fin];
    }

    function rendreSemaine(now) {
        const jours = Array.from({ length: 7 }, (_, i) => {
            const date = iso(now.date, i);
            const series = [{ marche: false, plages: plagesDuJour(donnees, date), genre: etatDuJour(donnees, date).genre }];
            lieux.forEach((l) => { if (enSaison(l, date)) series.push({ marche: true, nom: l.nom, plages: plagesDuJour(l, date) }); });
            return { date, series };
        });
        const [deb, fin] = bornes(jours), span = fin - deb;
        const pos = (m) => ((m - deb) / span).toFixed(4);
        sem.replaceChildren();
        const ech = el('li', 'practical-info-vivant-echelle');
        ech.setAttribute('aria-hidden', 'true');
        const piste = el('div', 'practical-info-vivant-piste');
        for (let m = Math.ceil(deb / 120) * 120; m <= fin; m += 120) {
            const t = el('span', m === fin ? 'is-fin' : '', `${m / 60}${NB}h`);
            t.style.setProperty('--p', pos(m));
            if ((m / 120) % 2) t.classList.add('is-petit');
            piste.append(t);
        }
        ech.append(el('div'), piste, el('div'));
        sem.append(ech);
        let aMarche = false;
        jours.forEach((j, i) => {
            const d = new Date(`${j.date}T00:00:00Z`);
            const li = el('li', 'practical-info-vivant-jour');
            if (i === 0) li.setAttribute('aria-current', 'date');
            const nom = el('div', 'practical-info-vivant-jour-nom');
            nom.append(el('span', 'practical-info-vivant-jn', maj(new Intl.DateTimeFormat(lang, { timeZone: 'UTC', weekday: 'long' }).format(d))),
                el('span', 'practical-info-vivant-jd', new Intl.DateTimeFormat(lang, { timeZone: 'UTC', day: 'numeric', month: 'short' }).format(d)));
            if (i === 0) nom.append(el('span', 'practical-info-vivant-auj', ui.aujourdhui));
            const pi = el('div', 'practical-info-vivant-piste');
            pi.setAttribute('aria-hidden', 'true');
            const tx = el('p', 'practical-info-vivant-jour-texte');
            const principale = j.series[0];
            if (!principale.plages.length) {
                const mots = { rdv: ui.jourRendezVous, fermeture: ui.jourFermeture };
                const texte = maj(mots[principale.genre] || ui.jourFerme);
                pi.append(el('span', 'practical-info-vivant-ferme', texte));
                tx.append(el('span', 'is-vide', texte));
            }
            j.series.forEach((s) => s.plages.forEach((p) => {
                if (s.marche) aMarche = true;
                const b = el('span', `practical-info-vivant-barre${s.marche ? ' is-marche' : ''}`);
                b.style.setProperty('--s', pos(p[0]));
                b.style.setProperty('--l', ((p[1] - p[0]) / span).toFixed(4));
                b.style.setProperty('--i', i);
                pi.append(b);
                const txt = s.marche && L('lLieu') ? modele(L('lLieu'), { nom: s.nom, heures: plage(p) }) : plage(p);
                tx.append(el('span', '', txt));
            }));
            if (i === 0) {
                const n = el('span', 'practical-info-vivant-now');
                n.dataset.vivantNow = '';
                n.hidden = true;
                n.dataset.deb = deb;
                n.dataset.span = span;
                pi.append(n);
            }
            li.append(nom, pi, tx);
            sem.append(li);
        });
        legende.replaceChildren();
        const item = (cls, txt) => { const li = el('li'); li.append(el('i', cls), txt); return li; };
        if (L('lPrincipal')) legende.append(item('', L('lPrincipal')));
        if (aMarche) lieux.forEach((l) => legende.append(item('is-marche', l.nom)));
        if (L('lMaintenant')) { const li = item('is-now', L('lMaintenant')); li.dataset.vivantLegNow = ''; legende.append(li); }
        sem.hidden = false;
        legende.hidden = false;
        section.classList.add('is-vivant');
        semaineDu = now.date;
        requestAnimationFrame(() => sem.classList.add('is-in'));
    }

    function placer(now) {
        const n = sem.querySelector('[data-vivant-now]');
        if (!n) return;
        const deb = +n.dataset.deb, span = +n.dataset.span;
        const ok = now.minutes >= deb && now.minutes <= deb + span;
        n.hidden = !ok;
        if (ok) n.style.setProperty('--n', ((now.minutes - deb) / span).toFixed(4));
        const l = legende.querySelector('[data-vivant-leg-now]');
        if (l) l.hidden = !ok;
    }

    function tour() {
        const now = heureDuSite(donnees.fuseau, simulee);
        rendreEtat(now);
        if (semaineDu !== now.date) rendreSemaine(now);
        placer(now);
    }
    tour();
    if (simulee) return;
    const suite = () => window.setTimeout(() => { tour(); suite(); }, 60000 - (Date.now() % 60000) + 50);
    suite();
    document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') tour(); });
}
