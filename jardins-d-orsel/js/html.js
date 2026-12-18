/**
 * html.js : gabarit de texte HTML qui échappe tout par défaut (C-048).
 *
 *   const carte = html`<h3>${titre}</h3>`;            // titre est échappé
 *   conteneur.innerHTML = html`<ul>${items.map(i => html`<li>${i}</li>`)}</ul>`;   // tableaux : mis bout à bout
 *   html`<h2>${brut(titreHtml)}</h2>`                  // brut() : réservé aux champs « …Html » du contrat
 *
 * Seul un résultat de html`` ou de brut() n'est jamais échappé une seconde fois. Toute autre valeur
 * (chaîne, nombre) l'est. Les tests interdisent d'affecter à innerHTML autre chose qu'un résultat de html``.
 */

class HtmlSur extends String {}

const ECHAPPEMENTS = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#x27;' };

export function echapper(valeur) {
    if (valeur === null || valeur === undefined || valeur === false) return '';
    if (valeur instanceof HtmlSur) return String(valeur);
    if (Array.isArray(valeur)) return valeur.map(echapper).join('');
    return String(valeur).replace(/[&<>"']/g, c => ECHAPPEMENTS[c]);
}

/** Marque une chaîne comme déjà sûre. Réservé aux contenus de confiance (champs « …Html » du contrat). */
export function brut(valeur) {
    return new HtmlSur(valeur ?? '');
}

export function html(morceaux, ...valeurs) {
    let sortie = morceaux[0];
    valeurs.forEach((v, i) => {
        sortie += echapper(v) + morceaux[i + 1];
    });
    return new HtmlSur(sortie);
}

/** Texte en paragraphes : sauts de ligne doubles = paragraphes, simples = <br>. Échappé. */
export function paragraphes(texte) {
    if (!texte) return html``;
    return html`${String(texte).split(/\n{2,}/).map(p => html`<p>${p.split('\n').map((l, i) => (i ? html`<br>${l}` : l))}</p>`)}`;
}

/** URL utilisable dans src ou href : http(s), mailto, tel, ancre ou chemin relatif. Sinon chaîne vide. */
export function urlSure(valeur, { autoriser = ['http:', 'https:', 'mailto:', 'tel:'] } = {}) {
    // Plan Fable, F-020 : comme le navigateur, retirer en tête et en fin les caractères U+0000 à U+0020, ignorer tabulations et sauts
    // de ligne, refuser « \ » (lu comme « / ») ; même règle que _url de outils/gabarits.py (gabarits_partages).
    const v = String(valeur ?? '').replace(/^[\u0000- ]+|[\u0000- ]+$/g, '');
    const net = v.replace(/[\t\n\r]/g, '');
    if (!v || net.startsWith('//') || v.includes('\\')) return ''; // une adresse « //hôte » est externe, pas relative
    if (net.startsWith('#') || net.startsWith('/') || net.startsWith('./') || net.startsWith('../')) return v;
    try {
        return autoriser.includes(new URL(v, 'https://exemple.invalid/').protocol) ? v : '';
    } catch {
        return '';
    }
}
