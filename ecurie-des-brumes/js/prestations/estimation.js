/* Prestations, version « estimation » (LOT-146) : le panneau calculateur. Lit l'îlot JSON `estimate` de la prestation (surface,
   options à parts {factor, low, high}, arrondi, jours) et affiche la fourchette. Calcul du contrat : pour chaque part, surface × factor
   arrondi à l'unité, × low et × high ; somme ; arrondie à `round` euros ; durée = surface / days.per arrondie au-dessus, au moins
   days.min. Libellés lus dans les data-t-* posés par le gabarit. Sans script, le gabarit montre déjà le prix texte et les taux. */
const NBSP = ' ';
const nombre = new Intl.NumberFormat('fr-FR');
const fmt = (n) => nombre.format(n).replace(/[ \s]/g, NBSP);
const euros = (n) => fmt(n) + NBSP + '€';

function remplir(motif, valeurs) {
  const frag = document.createDocumentFragment();
  String(motif || '').replace(/\{n\} /g, '{n}' + NBSP).split(/(\{\w+\})/).forEach((morceau) => {
    const cle = morceau.slice(1, -1);
    if (morceau[0] === '{' && cle in valeurs) {
      const fort = document.createElement('strong');
      fort.textContent = valeurs[cle];
      frag.append(fort);
    } else if (morceau) frag.append(morceau);
  });
  return frag;
}

function calculer(est, option, surface) {
  const arrondi = Math.max(1, est.round || 1);
  let bas = 0;
  let haut = 0;
  const parts = (option.parts || []).map((p) => {
    const facture = Math.round(surface * p.factor);
    bas += facture * p.low;
    haut += facture * p.high;
    return { facture, low: p.low, high: p.high };
  });
  const jours = est.days ? Math.max(est.days.min || 1, Math.ceil(surface / (est.days.per || 1))) : 0;
  return { bas: Math.round(bas / arrondi) * arrondi, haut: Math.round(haut / arrondi) * arrondi, parts, jours };
}

function monter(panneau) {
  let est;
  try { est = JSON.parse(panneau.querySelector('[data-est-donnees]').textContent); } catch (e) { return; }
  const options = est && est.options;
  if (!options || !options.length) return;
  const d = panneau.dataset;
  const champ = panneau.querySelector('input[type="range"]');
  const sortie = panneau.querySelector('[data-est-sortie]');
  const valeur = panneau.querySelector('[data-est-valeur]');
  const base = panneau.querySelector('[data-est-base]');
  const entre = panneau.querySelector('[data-est-entre]');
  const bascule = panneau.querySelector('[data-est-bascule]');
  const curseur = panneau.querySelector('[data-est-curseur]');
  const taux = panneau.querySelector('[data-est-taux]');
  const unite = est.unit || '';
  let actif = 0;

  function afficher() {
    const surface = Number(champ.value);
    const r = calculer(est, options[actif], surface);
    const texte = surface + NBSP + unite;
    valeur.textContent = texte;
    champ.setAttribute('aria-valuetext', texte);
    champ.style.setProperty('--p', ((surface - champ.min) / ((champ.max - champ.min) || 1)) * 100 + '%');
    const lo = document.createElement('span');
    lo.textContent = euros(r.bas);
    const et = document.createElement('span');
    et.className = 'services-estimation-et';
    et.textContent = d.tEt;
    const hi = document.createElement('span');
    hi.textContent = euros(r.haut);
    sortie.replaceChildren(lo, et, hi);
    const morceaux = [d.tBase + ' '];
    r.parts.forEach((p, i) => {
      if (i) morceaux.push(' ' + d.tPuis + ' ');
      morceaux.push(remplir(d.tPart, { surface: p.facture + NBSP + unite, low: euros(p.low), high: euros(p.high), unit: unite }));
    });
    if (r.jours) {
      morceaux.push(', ');
      morceaux.push(remplir(r.jours > 1 ? d.tJours : d.tJour, { n: String(r.jours) }));
    }
    morceaux.push('.');
    base.replaceChildren(...morceaux);
  }

  if (options.length > 1) {
    options.forEach((o, i) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.setAttribute('role', 'radio');
      b.textContent = o.label;
      b.addEventListener('click', () => choisir(i, false));
      bascule.append(b);
    });
    bascule.hidden = false;
    bascule.addEventListener('keydown', (e) => {
      const pas = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key];
      if (!pas) return;
      e.preventDefault();
      choisir((actif + pas + options.length) % options.length, true);
    });
  }
  function choisir(i, focus) {
    actif = i;
    [...bascule.children].forEach((b, j) => {
      b.setAttribute('aria-checked', String(j === i));
      b.tabIndex = j === i ? 0 : -1;
      if (focus && j === i) b.focus();
    });
    afficher();
  }

  champ.addEventListener('input', afficher);
  entre.hidden = false;
  curseur.hidden = false;
  if (taux) taux.hidden = true;
  panneau.classList.add('est-actif');
  choisir(0, false);
}

export function init(section) {
  section.querySelectorAll('[data-est]').forEach(monter);
}
