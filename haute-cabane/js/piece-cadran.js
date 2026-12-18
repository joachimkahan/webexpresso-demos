/**
 * Cadran du cartel (LOT-143, D-352) : le plateau où la signature se pose est une ellipse en perspective ; son bord avant porte les
 * étapes du métier (liste [data-piece-etapes] de la fiche). Glisser le long du bord, toucher un nom ou une graduation, ou le clavier
 * (role="slider") règle la valeur ; le bloc [data-piece] reçoit « piece:reglage » ({ valeur de 0 à 1, etape }) et la fiche marque
 * l'étape en cours (aria-current). Le cadran n'apparaît qu'une fois la signature prête (data-signature="prete") : avec le secours
 * seul, la fiche garde la liste complète. Rien n'est redessiné au repos ; au doigt, la page défile hors du repère.
 * Réglages par le site (CSS) : --cadran-cx et --cadran-y (centre, part de la largeur et de la hauteur de la scène), --cadran-rx
 * (demi-largeur, part de la largeur), --cadran-aplat (rapport hauteur / largeur de l'ellipse). Le module garde lui-même les noms dans
 * le cadre : il remonte l'arc s'ils tombaient sous la section, ramène un nom qui sortirait sur le côté, et ne montre que celui de
 * l'étape en cours quand ils se toucheraient (data-serre ; toujours au téléphone).
 */
const NS = 'http://www.w3.org/2000/svg';
const MARGE = 0.1; // part de l'arc laissée libre à chaque bout : les noms des étapes extrêmes ne tombent pas sur les flancs de l'ellipse

function lireNombre(style, nom, defaut) {
    const v = parseFloat(style.getPropertyValue(nom));
    return Number.isFinite(v) ? v : defaut;
}

function monter(section) {
    const bloc = section.querySelector('[data-piece]');
    const plateau = section.querySelector('.piece-plateau');
    const liste = section.querySelector('[data-piece-etapes]');
    if (!bloc || !plateau || !liste || bloc.querySelector('[data-piece-cadran]')) return;
    const elements = [...liste.children];
    const etapes = elements.map((li) => ({ seuil: Number(li.dataset.seuil) / 100, nom: li.querySelector('.piece-etape-nom')?.textContent.trim() || '' }));
    if (etapes.length < 2) return;

    const cadran = document.createElement('div');
    cadran.className = 'piece-cadran';
    cadran.dataset.pieceCadran = '';
    const trace = document.createElementNS(NS, 'svg');
    trace.setAttribute('class', 'piece-cadran-trace');
    trace.setAttribute('aria-hidden', 'true');
    const halo = document.createElementNS(NS, 'path'); // sous le filet, au ton du fond : l'arc reste visible sur une image claire ou sombre
    halo.setAttribute('class', 'piece-cadran-halo');
    const arriere = document.createElementNS(NS, 'path');
    arriere.setAttribute('class', 'piece-cadran-arriere');
    const avant = document.createElementNS(NS, 'path');
    avant.setAttribute('class', 'piece-cadran-avant');
    const graduations = etapes.map(() => {
        const l = document.createElementNS(NS, 'line');
        l.setAttribute('class', 'piece-cadran-graduation');
        return l;
    });
    // la moitié arrière de l'ellipse vit dans son propre calque, sous la scène : le fond de la scène étant transparent, l'objet la
    // masque exactement là où il se trouve, quelle que soit sa rotation ou sa taille (D-360) ; le reste reste en surimpression
    const fond = document.createElementNS(NS, 'svg');
    fond.setAttribute('class', 'piece-cadran-trace piece-cadran-fond');
    fond.setAttribute('aria-hidden', 'true');
    fond.append(arriere);
    trace.append(halo, avant, ...graduations); // dessin fixe : seul le repère bouge (son calque, sans rien redessiner)
    const noms = etapes.map((e, i) => {
        const n = document.createElement('span');
        n.className = 'piece-cadran-nom';
        n.textContent = e.nom;
        n.dataset.i = String(i);
        n.setAttribute('aria-hidden', 'true');
        return n;
    });
    const repere = document.createElement('div');
    repere.className = 'piece-cadran-repere';
    repere.setAttribute('role', 'slider');
    repere.dataset.sceneCommande = '';
    repere.tabIndex = 0;
    repere.setAttribute('aria-valuemin', '0');
    repere.setAttribute('aria-valuemax', '100');
    const titre = section.querySelector('.section-title')?.textContent.trim();
    repere.setAttribute('aria-label', titre ? `Étapes : ${titre}` : 'Étapes du métier');
    cadran.append(trace, ...noms, repere);

    let g = { cx: 0, cy: 0, rx: 1, ry: 1 };
    let valeur = 0;
    let etapeMarquee = -1;
    let envoye = 0; // pourcentage entier déjà annoncé à la scène (elle démarre à 0)
    const angle = (v) => Math.PI * (1 - (MARGE + (1 - 2 * MARGE) * v)); // gauche (v = 0) vers droite (v = 1) par le bord avant
    const point = (v) => {
        const a = angle(v);
        return [g.cx + g.rx * Math.cos(a), g.cy + g.ry * Math.sin(a)];
    };
    const etapeDe = (v) => {
        let i = 0;
        etapes.forEach((e, k) => { if (e.seuil <= v + 1e-6) i = k; });
        return i;
    };

    const placer = () => {
        const [x, y] = point(valeur);
        repere.style.setProperty('--cadran-x', `${x.toFixed(1)}px`);
        repere.style.setProperty('--cadran-y-px', `${y.toFixed(1)}px`);
    };
    const mesurer = () => {
        const scene = bloc.getBoundingClientRect();
        const boite = cadran.getBoundingClientRect();
        if (!scene.width || !boite.width) return;
        const style = getComputedStyle(section);
        const haut = scene.top - boite.top;
        // tailles des noms et place permise (la scène sur les côtés, le plateau vers le bas) : tout se lit avant d'écrire
        const tailles = noms.map((n) => ({ l: n.offsetWidth, h: n.offsetHeight }));
        const permis = { gauche: scene.left - boite.left + 8, droite: scene.right - boite.left - 8, bas: plateau.getBoundingClientRect().bottom - boite.top - 6 };
        g = {
            cx: scene.left - boite.left + scene.width * lireNombre(style, '--cadran-cx', 0.5),
            cy: haut + scene.height * lireNombre(style, '--cadran-y', 0.8),
            rx: scene.width * lireNombre(style, '--cadran-rx', 0.42),
        };
        g.ry = g.rx * lireNombre(style, '--cadran-aplat', 0.2);
        g.cy -= Math.max(0, g.cy + g.ry + 14 + Math.max(...tailles.map((t) => t.h)) - permis.bas);
        trace.setAttribute('viewBox', `0 0 ${boite.width.toFixed(1)} ${boite.height.toFixed(1)}`);
        fond.setAttribute('viewBox', trace.getAttribute('viewBox')); // même boîte que le cadran : le bloc entier
        // moitié arrière, derrière l'objet : de droite à gauche par le haut de l'ellipse
        let d = '';
        for (let i = 0; i <= 48; i += 1) {
            const a = (Math.PI * i) / 48;
            d += `${i ? 'L' : 'M'}${(g.cx + g.rx * Math.cos(a)).toFixed(1)} ${(g.cy - g.ry * Math.sin(a)).toFixed(1)}`;
        }
        arriere.setAttribute('d', d);
        // bord avant entier (de flanc à flanc) ; l'arc gradué en occupe le milieu
        let bord = '';
        for (let i = 0; i <= 48; i += 1) {
            const a = Math.PI * (1 - i / 48);
            bord += `${i ? 'L' : 'M'}${(g.cx + g.rx * Math.cos(a)).toFixed(1)} ${(g.cy + g.ry * Math.sin(a)).toFixed(1)}`;
        }
        avant.setAttribute('d', bord);
        halo.setAttribute('d', bord);
        const places = [];
        etapes.forEach((e, i) => {
            const [x, y] = point(e.seuil);
            graduations[i].setAttribute('x1', x.toFixed(1));
            graduations[i].setAttribute('y1', (y - 5).toFixed(1));
            graduations[i].setAttribute('x2', x.toFixed(1));
            graduations[i].setAttribute('y2', (y + 5).toFixed(1));
            // le nom s'écarte de la courbe vers l'extérieur (normale à l'ellipse) ; à gauche il finit au point, à droite il y commence
            const a = angle(e.seuil);
            const nx = Math.cos(a) / g.rx;
            const ny = Math.sin(a) / g.ry;
            const n = Math.hypot(nx, ny) || 1;
            const seuilBord = scene.width < 600 ? 0.25 : 0.5; // plateau étroit : les derniers noms partent vers l'extérieur, ils ne se chevauchent pas
            const { l } = tailles[i];
            let nomX = x + (nx / n) * 12;
            let nomY = y + (ny / n) * 12 + 2;
            let bordNom = nx / n < -seuilBord ? 'fin' : nx / n > seuilBord ? 'debut' : '';
            if ((bordNom === 'fin' && nomX - l < permis.gauche) || (bordNom === 'debut' && nomX + l > permis.droite)) {
                bordNom = ''; // pas la place à côté du point : le nom passe dessous, ramené dans le cadre
                nomY = y + 16;
            }
            if (!bordNom) nomX = Math.min(permis.droite - l / 2, Math.max(permis.gauche + l / 2, nomX));
            places.push({ g: bordNom === 'fin' ? nomX - l : bordNom === 'debut' ? nomX : nomX - l / 2, l, y: nomY });
            noms[i].style.setProperty('--cadran-x', `${nomX.toFixed(1)}px`);
            noms[i].style.setProperty('--cadran-y-px', `${nomY.toFixed(1)}px`);
            noms[i].dataset.bord = bordNom;
        });
        // deux noms voisins qui se toucheraient : seul celui de l'étape en cours se montre
        cadran.toggleAttribute('data-serre', places.some((p, i) => i && Math.abs(p.y - places[i - 1].y) < tailles[i].h && p.g < places[i - 1].g + places[i - 1].l + 6));
        placer();
    };

    const regler = (v, annoncer = true) => {
        valeur = Math.min(1, Math.max(0, v));
        const i = etapeDe(valeur);
        const pourcent = String(Math.round(valeur * 100));
        // la scène d'abord, avant toute écriture dans la page : si elle lit une mesure, rien n'est à recalculer en urgence ;
        // une fois par pourcentage entier, comme un curseur : le grain ne se redessine pas pour un écart que l'œil ne voit pas
        if (annoncer && Number(pourcent) !== envoye) {
            envoye = Number(pourcent);
            bloc.dispatchEvent(new CustomEvent('piece:reglage', { detail: { valeur, etape: i } }));
        }
        if (repere.getAttribute('aria-valuenow') !== pourcent) repere.setAttribute('aria-valuenow', pourcent);
        if (i !== etapeMarquee) { // la fiche et les noms ne changent qu'au passage d'une étape : pas de mise en page à chaque déplacement
            etapeMarquee = i;
            repere.setAttribute('aria-valuetext', etapes[i].nom);
            elements.forEach((li, k) => (k === i ? li.setAttribute('aria-current', 'step') : li.removeAttribute('aria-current')));
            noms.forEach((n, k) => n.toggleAttribute('data-actif', k === i));
        }
        placer();
    };

    // pointeur → valeur : angle du point sur l'ellipse, ramené au bord avant ; seuls le repère et les noms reçoivent le pointeur
    // (le reste du cadran laisse passer le geste vers la scène : on fait tourner l'objet en glissant dessus)
    let boite = null;
    let decalage = [0, 0];
    const depuisPointeur = (e) => {
        const x = (e.clientX - decalage[0] - boite.left - g.cx) / g.rx;
        const y = (e.clientY - decalage[1] - boite.top - g.cy) / g.ry;
        const a = y >= 0 ? Math.atan2(y, x) : (x < 0 ? Math.PI : 0);
        return (1 - a / Math.PI - MARGE) / (1 - 2 * MARGE);
    };
    let tire = false;
    let nomTouche = null;
    cadran.addEventListener('pointerdown', (e) => {
        if (e.target.classList.contains('piece-cadran-nom')) {
            // au doigt, un nom ne règle qu'au relâcher sur place : un doigt qui fait défiler la page ne change pas l'étape
            if (e.pointerType === 'mouse') regler(etapes[Number(e.target.dataset.i)].seuil);
            else nomTouche = [e.target, e.clientX, e.clientY];
            return;
        }
        e.preventDefault(); // aucune sélection de texte en glissant le repère
        boite = cadran.getBoundingClientRect();
        const r = repere.getBoundingClientRect();
        decalage = [e.clientX - (r.left + r.width / 2), e.clientY - (r.top + r.height / 2)]; // le repère ne saute pas au premier appui
        tire = true;
        cadran.setPointerCapture(e.pointerId);
        cadran.toggleAttribute('data-tire', true);
    });
    // au plus un réglage par image affichée : un pointeur rapide envoie plusieurs déplacements par image (la scène se redessine à
    // chaque réglage)
    let attendue = null;
    let demande = 0;
    cadran.addEventListener('pointermove', (e) => {
        if (!tire) return;
        attendue = depuisPointeur(e);
        if (!demande) {
            demande = requestAnimationFrame(() => {
                demande = 0;
                regler(attendue);
            });
        }
    });
    const lacher = () => {
        tire = false;
        cadran.removeAttribute('data-tire');
    };
    cadran.addEventListener('pointerup', (e) => {
        if (nomTouche && Math.hypot(e.clientX - nomTouche[1], e.clientY - nomTouche[2]) < 10) regler(etapes[Number(nomTouche[0].dataset.i)].seuil);
        nomTouche = null;
        lacher();
    });
    cadran.addEventListener('pointercancel', () => {
        nomTouche = null;
        lacher();
    });

    repere.addEventListener('keydown', (e) => {
        if (e.altKey || e.ctrlKey || e.metaKey) return; // raccourcis du navigateur (page précédente…) laissés passer
        const i = etapeDe(valeur);
        const voisine = (k) => etapes[Math.min(etapes.length - 1, Math.max(0, k))].seuil;
        const nouvelle = {
            ArrowRight: valeur + 0.02, ArrowUp: valeur + 0.02, ArrowLeft: valeur - 0.02, ArrowDown: valeur - 0.02,
            PageUp: voisine(i + 1), PageDown: voisine(valeur > etapes[i].seuil + 1e-6 ? i : i - 1), Home: 0, End: 1,
        }[e.key];
        if (nouvelle === undefined) return;
        e.preventDefault();
        regler(nouvelle);
    });

    // la liste de la fiche commande aussi la scène (D-595) : le nom de chaque étape devient un bouton (clavier : Tab puis Entrée) et
    // toute la ligne répond au clic ; même boîte que le texte qu'il remplace, la fiche ne bouge pas
    const boutons = elements.map((li, k) => {
        const nom = li.querySelector('.piece-etape-nom');
        if (!nom) return null;
        const b = document.createElement('button');
        b.type = 'button';
        b.className = 'piece-etape-bouton';
        nom.replaceWith(b);
        b.append(nom);
        b.dataset.i = String(k);
        return b;
    });
    const choisir = (e) => {
        const li = e.target.closest('li');
        const k = elements.indexOf(li);
        if (k < 0) return;
        regler(etapes[k].seuil);
    };
    liste.addEventListener('click', choisir);

    bloc.prepend(fond); // sous la scène (piece-cadran.css : z-index -1 dans le bloc isolé)
    bloc.append(cadran); // en surimpression dans le bloc de la scène : sa hauteur ne change pas
    const taille = new ResizeObserver(mesurer);
    sansSaut(section, () => {
        section.toggleAttribute('data-cadran', true);
        taille.observe(plateau);
        mesurer();
        regler(0, false); // la signature vient de se dessiner à son état de départ
    });
    // contexte 3D perdu : la signature remet son image de secours ; le cadran se retire, la fiche retrouve toutes ses étapes
    const retour = new MutationObserver(() => {
        if (bloc.dataset.signature !== 'secours') return;
        retour.disconnect();
        taille.disconnect();
        cadran.remove();
        fond.remove();
        liste.removeEventListener('click', choisir);
        boutons.forEach((b) => b?.replaceWith(...b.childNodes)); // la liste redevient un texte : la scène n'est plus là pour répondre
        sansSaut(section, () => {
            section.removeAttribute('data-cadran');
            section.removeAttribute('data-cadran-attendu');
            elements.forEach((li) => li.removeAttribute('aria-current'));
        });
    });
    retour.observe(bloc, { attributes: true, attributeFilter: ['data-signature'] });
}

/** La fiche change de hauteur avec le cadran (seul le détail de l'étape en cours se lit). Cas ordinaire : la fiche a déjà cette forme
 *  depuis la demande de la signature (data-cadran-attendu, main.js), le cadran ne change plus rien. Reste le retour au secours (liste
 *  complète) : si la section est entièrement passée au-dessus de l'écran, la page défile de l'écart pour que ce qui est vu reste en
 *  place. Chrome compte pourtant ce décalage compensé dans le CLS (LOT-163, mesuré : 0,13 à 390 px) : la compensation n'est qu'un
 *  repli, la vraie parade est de ne pas changer de hauteur. */
function sansSaut(section, changer) {
    const avant = section.getBoundingClientRect();
    changer();
    if (avant.bottom > 0) return;
    const ecart = section.getBoundingClientRect().bottom - avant.bottom;
    if (Math.abs(ecart) >= 1) window.scrollBy({ top: ecart, behavior: 'instant' });
}

/** Monte le cadran de chaque cartel dès que sa signature est prête ; rien si elle reste au secours. */
export function initCadran() {
    document.querySelectorAll('[data-section="signaturePiece"]').forEach((section) => {
        const bloc = section.querySelector('[data-piece]');
        if (!bloc || !section.querySelector('[data-piece-etapes]')) return;
        if (bloc.dataset.signature === 'prete') {
            monter(section);
            return;
        }
        const guet = new MutationObserver(() => {
            if (bloc.dataset.signature === 'prete') {
                guet.disconnect();
                monter(section);
            } else if (bloc.dataset.signature === 'secours') {
                guet.disconnect();
                sansSaut(section, () => section.removeAttribute('data-cadran-attendu'));
            }
        });
        guet.observe(bloc, { attributes: true, attributeFilter: ['data-signature'] });
    });
}
