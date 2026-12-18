/**
 * ilots.js : lecture des îlots de données JSON de la page (<script type="application/json" id="…">), écrits à la génération.
 */

const cache = new Map();

export function ilot(id, parDefaut = null) {
    if (cache.has(id)) return cache.get(id);
    let valeur = parDefaut;
    try {
        const brut = document.getElementById(id)?.textContent;
        if (brut) valeur = JSON.parse(brut);
    } catch { /* îlot illisible : valeur par défaut */ }
    cache.set(id, valeur);
    return valeur;
}
