/**
 * galerie.js : comportements des quatre versions de la galerie du LOT-145 (chantiers, index-lieux, planche, series), chargé à l'approche
 * du bloc (main.js). Chaque bloc porte data-galerie="<version>" ; le module y pose data-pret quand il a pris la main : la feuille ne
 * change la présentation qu'à ce moment-là, sinon le contenu écrit par le gabarit reste lisible tel quel. Rien ne bouge tout seul ;
 * le mouvement réduit coupe les animations (la feuille, et ici l'animation de rideau).
 */

const reduit = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

/** chantiers : piste à arrêts ; la réalisation la plus proche du centre devient la courante (positions, compteur, flèches) ;
 * le bouton rond (ou Échap) lève et baisse le voile du parti pris. */
function chantiers(bloc) {
    const piste = bloc.querySelector('[data-galerie-piste]');
    const pieces = [...piste.children];
    const n = pieces.length;
    const positions = [...bloc.querySelectorAll('[data-galerie-position]')];
    const rang = bloc.querySelector('[data-galerie-rang]');
    const precedent = bloc.querySelector('[data-galerie-precedent]');
    const suivant = bloc.querySelector('[data-galerie-suivant]');
    let courant = 0;
    let image = 0;
    const gauche = (i) => pieces[i].offsetLeft - (piste.clientWidth - pieces[i].offsetWidth) / 2;
    const aller = (i) => piste.scrollTo({ left: gauche(Math.max(0, Math.min(n - 1, i))), behavior: reduit() ? 'auto' : 'smooth' });
    const marquer = (i) => {
        courant = i;
        pieces.forEach((p, k) => p.toggleAttribute('data-actif', k === i));
        positions.forEach((b, k) => (k === i ? b.setAttribute('aria-current', 'true') : b.removeAttribute('aria-current')));
        if (rang) rang.textContent = String(i + 1);
        precedent.setAttribute('aria-disabled', String(i === 0));
        suivant.setAttribute('aria-disabled', String(i === n - 1));
    };
    const mesurer = () => {
        image = 0;
        const centre = piste.scrollLeft + piste.clientWidth / 2;
        let meilleur = 0;
        let ecart = Infinity;
        pieces.forEach((p, k) => {
            const e = Math.abs(p.offsetLeft + p.offsetWidth / 2 - centre);
            if (e < ecart) { ecart = e; meilleur = k; }
        });
        if (meilleur !== courant) marquer(meilleur);
    };
    const fermer = (sauf) => pieces.forEach((p) => {
        if (p === sauf) return;
        p.classList.remove('est-ouvert');
        p.querySelector('[data-galerie-bascule]')?.setAttribute('aria-expanded', 'false');
    });
    piste.addEventListener('scroll', () => { if (!image) image = requestAnimationFrame(mesurer); }, { passive: true });
    positions.forEach((b, k) => b.addEventListener('click', () => aller(k)));
    precedent.addEventListener('click', () => { if (precedent.getAttribute('aria-disabled') !== 'true') aller(courant - 1); });
    suivant.addEventListener('click', () => { if (suivant.getAttribute('aria-disabled') !== 'true') aller(courant + 1); });
    bloc.addEventListener('keydown', (e) => {
        if (e.key === 'Escape') { fermer(); return; }
        if (e.target !== piste) return;
        const cible = { ArrowRight: courant + 1, ArrowLeft: courant - 1, Home: 0, End: n - 1 }[e.key];
        if (cible === undefined) return;
        e.preventDefault();
        aller(cible);
    });
    pieces.forEach((p) => {
        const bascule = p.querySelector('[data-galerie-bascule]');
        if (!bascule) return;
        bascule.hidden = false;
        bascule.addEventListener('click', () => {
            const ouvert = !p.classList.contains('est-ouvert');
            fermer(p);
            p.classList.toggle('est-ouvert', ouvert);
            bascule.setAttribute('aria-expanded', String(ouvert));
        });
    });
    window.addEventListener('resize', () => piste.scrollTo({ left: gauche(courant) }), { passive: true });
    bloc.querySelector('[data-galerie-commandes]').hidden = false;
    bloc.setAttribute('data-pret', '');
    piste.scrollTo({ left: gauche(0) });
    marquer(0);
}

/** index-lieux : la ligne survolée (souris), prise au clavier ou touchée devient active ; dès 900 px sa photo se dévoile en rideau
 * par-dessus la précédente ; au téléphone elle s'ouvre sous la ligne. Flèches, Début et Fin passent d'une ligne à l'autre. */
function indexLieux(bloc) {
    const lignes = [...bloc.querySelectorAll('.lieux-ligne')];
    const boutons = lignes.map((l) => l.querySelector('[data-galerie-ligne]'));
    let courant = 0;
    let plan = 1;
    const activer = (i) => {
        if (i === courant) return;
        lignes[courant].classList.remove('est-actif');
        boutons[courant].setAttribute('aria-expanded', 'false');
        courant = i;
        const ligne = lignes[i];
        const photo = ligne.querySelector('.lieux-photo');
        ligne.classList.add('est-actif');
        boutons[i].setAttribute('aria-expanded', 'true');
        photo.classList.add('est-decouverte');
        plan += 1;
        photo.style.setProperty('--plan', String(plan));
        if (!reduit() && photo.animate && window.matchMedia('(min-width: 900px)').matches) {
            const courbe = getComputedStyle(bloc).getPropertyValue('--ease-out').trim() || 'ease-out';
            photo.animate([{ clipPath: 'inset(0 0 100% 0)' }, { clipPath: 'inset(0 0 0% 0)' }], { duration: 620, easing: courbe });
            photo.querySelector('img')?.animate([{ transform: 'scale(1.06)' }, { transform: 'scale(1)' }], { duration: 760, easing: courbe });
        }
    };
    boutons.forEach((b, i) => {
        b.addEventListener('pointerenter', (e) => { if (e.pointerType === 'mouse') activer(i); });
        b.addEventListener('focus', () => activer(i));
        b.addEventListener('click', () => activer(i));
        b.addEventListener('keydown', (e) => {
            const cible = { ArrowDown: i + 1, ArrowRight: i + 1, ArrowUp: i - 1, ArrowLeft: i - 1, Home: 0, End: boutons.length - 1 }[e.key];
            if (cible === undefined) return;
            e.preventDefault();
            boutons[(cible + boutons.length) % boutons.length].focus();
        });
    });
    bloc.setAttribute('data-pret', '');
}

/** planche : le nom d'une case ouvre sa planche à la place de la grille (la photo, elle, s'agrandit : dialogs.js) ; Fermer ou Échap referme et rend le focus à la case. Chaque photo de
 * planche prend la proportion de son fichier, pour que les deux colonnes finissent à la même hauteur sans blanc. */
function planche(bloc) {
    const liens = [...bloc.querySelectorAll('[data-galerie-ouvrir]')];
    const planches = new Map([...bloc.querySelectorAll('[data-galerie-planche]')].map((p) => [p.dataset.galeriePlanche, p]));
    let ouverte = null;
    let origine = null;
    planches.forEach((p) => {
        p.querySelectorAll('.galplanche-photo').forEach((f, k) => {
            const img = f.querySelector('img');
            const l = Number(img?.getAttribute('width'));
            const h = Number(img?.getAttribute('height'));
            if (l && h) f.style.setProperty('--proportion', `${l} / ${h}`);
            f.style.setProperty('--rang', String(k));
        });
        const fermer = p.querySelector('[data-galerie-fermer]');
        fermer.hidden = false;
        fermer.addEventListener('click', () => refermer());
    });
    const refermer = () => {
        if (!ouverte) return;
        ouverte.classList.remove('est-ouverte', 'est-entree');
        bloc.classList.remove('est-ouverte');
        origine?.setAttribute('aria-expanded', 'false');
        ouverte = null;
        origine?.focus({ preventScroll: true });
        origine?.scrollIntoView({ block: 'center' });
    };
    const ouvrir = (lien) => {
        const p = planches.get(lien.dataset.galerieOuvrir);
        if (!p) return;
        if (ouverte) ouverte.classList.remove('est-ouverte', 'est-entree');
        ouverte = p;
        origine = lien;
        lien.setAttribute('aria-expanded', 'true');
        bloc.classList.add('est-ouverte');
        p.classList.add('est-ouverte');
        bloc.scrollIntoView({ block: 'start' });
        p.querySelector('.galplanche-nom')?.focus({ preventScroll: true });
        requestAnimationFrame(() => requestAnimationFrame(() => p.classList.add('est-entree')));
    };
    liens.forEach((lien, i) => {
        lien.addEventListener('click', (e) => { e.preventDefault(); ouvrir(lien); });
        lien.addEventListener('keydown', (e) => {
            const pas = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key];
            if (!pas) return;
            e.preventDefault();
            liens[(i + pas + liens.length) % liens.length].focus();
        });
    });
    // Échap avec une photo agrandie par-dessus : la fenêtre se referme seule, la planche reste ouverte
    bloc.addEventListener('keydown', (e) => {
        if (e.key !== 'Escape' || !ouverte || document.querySelector('dialog[open]')) return;
        e.preventDefault();
        refermer();
    });
    bloc.setAttribute('data-pret', '');
}

/** series : la visionneuse se remplit à partir des séries écrites par le gabarit ; une pièce à la fois, vignettes et flèches pour
 * changer de pièce, boutons pour changer de série (s'il y en a plusieurs). */
function series(bloc) {
    const donnees = [...bloc.querySelectorAll('[data-galerie-serie]')].map((s) => ({
        nom: s.querySelector('.series-serie-nom')?.textContent.trim() || '',
        phrase: s.querySelector('.series-serie-phrase')?.textContent.trim() || '',
        pieces: [...s.querySelectorAll('.series-piece')].map((p) => {
            const img = p.querySelector('img');
            return {
                src: img.getAttribute('src'),
                largeur: img.getAttribute('width') || '',
                hauteur: img.getAttribute('height') || '',
                srcset: img.getAttribute('srcset') || '',
                alt: img.getAttribute('alt') || '',
                nom: p.querySelector('.series-piece-nom')?.textContent.trim() || '',
                texte: p.querySelector('.series-piece-texte')?.textContent.trim() || '',
                specs: [...p.querySelectorAll('.series-specs dt')].map((dt) => [dt.textContent, dt.nextElementSibling?.textContent || '']),
            };
        }),
    })).filter((s) => s.pieces.length);
    const vue = bloc.querySelector('[data-galerie-visionneuse]');
    if (!vue || !donnees.length) return;
    const $ = (nom) => vue.querySelector(`[data-galerie-${nom}]`);
    const onglets = $('onglets');
    const vignettes = $('vignettes');
    const image = $('image');
    const agrandir = image.closest('[data-galerie-agrandir]');
    const compteur = $('compteur');
    const libellePiece = compteur.dataset.libellePiece || 'Pièce';
    const libelleSur = compteur.dataset.libelleSur || 'sur';
    let s = 0;
    let p = 0;
    let boutonsSerie = [];
    let boutonsPiece = [];
    if (donnees.length > 1) {
        boutonsSerie = donnees.map((se, i) => {
            const b = document.createElement('button');
            b.type = 'button';
            b.className = 'series-onglet';
            b.textContent = se.nom;
            b.addEventListener('click', () => { s = i; p = 0; vignetter(); afficher(); });
            onglets.append(b);
            return b;
        });
    } else {
        onglets.hidden = true;
    }
    const vignetter = () => {
        vignettes.textContent = '';
        boutonsPiece = donnees[s].pieces.map((pc, i) => {
            const b = document.createElement('button');
            b.type = 'button';
            b.className = 'series-vignette';
            b.setAttribute('aria-label', `${libellePiece} ${i + 1} ${libelleSur} ${donnees[s].pieces.length} : ${pc.nom}`);
            b.setAttribute('data-galerie-vignette', '');
            const t = document.createElement('img');
            t.loading = 'lazy'; // avant src : posé après, la vignette part au chargement de la page (requêtes initiales)
            t.alt = '';
            t.width = 240;
            t.height = 240;
            if (pc.srcset) { t.srcset = pc.srcset; t.sizes = '88px'; }
            t.src = pc.src;
            b.append(t);
            b.addEventListener('click', () => { p = i; afficher(); });
            vignettes.append(b);
            return b;
        });
    };
    const afficher = (premier = false) => {
        const se = donnees[s];
        const pc = se.pieces[p];
        $('nom').textContent = se.nom;
        $('phrase').textContent = se.phrase;
        compteur.textContent = `${p + 1} / ${se.pieces.length}`;
        compteur.setAttribute('aria-label', `${libellePiece} ${p + 1} ${libelleSur} ${se.pieces.length}, ${pc.nom}`);
        $('titre').textContent = pc.nom;
        $('texte').textContent = pc.texte;
        const dl = $('specs');
        dl.textContent = '';
        pc.specs.forEach(([cle, valeur]) => {
            const dt = document.createElement('dt');
            const dd = document.createElement('dd');
            dt.textContent = cle;
            dd.textContent = valeur;
            const ligne = document.createElement('div');
            ligne.append(dt, dd);
            dl.append(ligne);
        });
        boutonsSerie.forEach((b, i) => b.setAttribute('aria-pressed', String(i === s)));
        boutonsPiece.forEach((b, i) => (i === p ? b.setAttribute('aria-current', 'true') : b.removeAttribute('aria-current')));
        const active = boutonsPiece[p];
        if (active) vignettes.scrollTo({ left: Math.max(0, active.offsetLeft - (vignettes.clientWidth - active.offsetWidth) / 2), behavior: reduit() ? 'auto' : 'smooth' });
        const poser = () => {
            image.src = pc.src;
            if (pc.srcset) { image.srcset = pc.srcset; image.sizes = '(min-width: 821px) 38vw, 100vw'; } else image.removeAttribute('srcset');
            image.alt = pc.alt;
            if (pc.largeur && pc.hauteur) { image.setAttribute('width', pc.largeur); image.setAttribute('height', pc.hauteur); } else { image.removeAttribute('width'); image.removeAttribute('height'); }
            if (agrandir) {
                agrandir.dataset.url = pc.src;
                agrandir.dataset.alt = pc.alt;
                agrandir.setAttribute('aria-label', `${agrandir.dataset.libelle || ''} : ${pc.alt || pc.nom}`);
            }
            image.classList.remove('est-change');
        };
        if (premier || reduit()) { poser(); return; }
        image.classList.add('est-change');
        const avance = new Image();
        const fin = () => setTimeout(poser, 120);
        avance.addEventListener('load', fin, { once: true });
        avance.addEventListener('error', fin, { once: true });
        avance.src = pc.src;
    };
    vue.addEventListener('keydown', (e) => {
        if (e.altKey || e.ctrlKey || e.metaKey) return;
        const n = donnees[s].pieces.length;
        const cible = { ArrowRight: (p + 1) % n, ArrowLeft: (p - 1 + n) % n, Home: 0, End: n - 1 }[e.key];
        if (cible === undefined) return;
        e.preventDefault();
        p = cible;
        afficher();
        boutonsPiece[p]?.focus({ preventScroll: true });
    });
    vue.hidden = false;
    bloc.setAttribute('data-pret', '');
    vignetter();
    afficher(true);
}

const VERSIONS = { chantiers, 'index-lieux': indexLieux, planche, series };

/** Prise en main sans saut (LOT-163) : la présentation change de hauteur (series : la liste écrite par le gabarit devient une
 * visionneuse bien plus courte). Le module arrive à l'approche du bloc, parfois quand le visiteur l'a déjà atteint ou dépassé (défilement
 * rapide, réseau lent) : si le haut de la section est passé au-dessus de l'écran, la suite de la page garde sa place à l'écran
 * (sinon CLS de 0,4 à 1 en arrivant dans la liste avant le module). Haut de la section encore visible ou à venir : il reste en place. */
function sansSaut(bloc, prendreEnMain) {
    const section = bloc.closest('section') || bloc;
    const avant = section.getBoundingClientRect();
    prendreEnMain();
    if (avant.top >= 0) return;
    const ecart = section.getBoundingClientRect().bottom - avant.bottom;
    if (Math.abs(ecart) >= 1) window.scrollBy({ top: ecart, behavior: 'instant' });
}

export function initGaleries(racine = document) {
    racine.querySelectorAll('[data-galerie]').forEach((bloc) => {
        if (bloc.dataset.lie) return;
        bloc.dataset.lie = '1';
        sansSaut(bloc, () => VERSIONS[bloc.dataset.galerie]?.(bloc));
    });
}
