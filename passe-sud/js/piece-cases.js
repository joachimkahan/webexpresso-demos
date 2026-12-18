/**
 * Cases de la signature d'un paysage ou de plusieurs objets (D-562), à la place de l'arc : section [data-commande="images"] ou
 * [data-commande="reglages"], boutons radio déjà écrits dans la page (souris, doigt et flèches du clavier sans rien ajouter).
 * Le bloc [data-piece] reçoit les mêmes signaux qu'avec l'arc :
 *   - « piece:reglage » ({ valeur de 0 à 1, etape }) pour le premier réglage : valeur = seuil de l'étape choisie ;
 *   - « piece:second »  ({ cas }) pour le second réglage (reglages seulement).
 * Un choix fait avant que la scène soit prête lui est envoyé dès qu'elle l'est (data-signature="prete"). La scène dessine elle-même
 * les vues des cases « images » (canvas.piece-case-vue). Modèle : tests/fixtures/signature_propre_paysage/.
 */
function groupe(racine, envoyer) {
    const rangee = racine.querySelector('.piece-cases-rangee');
    const cases = [...rangee.querySelectorAll('.piece-case')];
    const phrases = [...racine.querySelectorAll('.piece-cases-phrases > p')];
    const annonce = racine.querySelector('.piece-cases-annonce');
    const boutons = cases.map((c) => c.querySelector('input'));
    const choisie = () => Math.max(0, boutons.findIndex((b) => b.checked));
    const depart = Math.max(0, cases.findIndex((c) => c.hasAttribute('data-actif')));
    let marquee = depart;
    const marquer = () => {
        const i = choisie();
        if (i === marquee) return;
        marquee = i;
        cases.forEach((c, k) => c.toggleAttribute('data-actif', k === i));
        phrases.forEach((p, k) => p.toggleAttribute('data-actif', k === i));
        annonce.textContent = phrases[i].textContent;
    };
    const choisir = () => {
        rangee.dataset.touche = '';
        marquer();
        envoyer(choisie());
    };
    boutons.forEach((b) => {
        b.addEventListener('change', choisir);
        // à la souris, la case répond dès l'appui ; au doigt, au relâcher : faire défiler la page ne change rien
        b.addEventListener('pointerdown', (e) => {
            if (e.pointerType !== 'mouse' || e.button !== 0 || b.checked) return;
            b.checked = true;
            choisir();
        });
    });
    marquer(); // choix fait avant l'arrivée de ce module
    return () => { if (choisie() !== depart) envoyer(choisie()); };
}

function monter(section) {
    const bloc = section.querySelector('[data-piece]');
    const seuils = [...section.querySelectorAll('[data-piece-etapes] > li')].map((li) => Number(li.dataset.seuil) / 100);
    const dire = (nom, detail) => bloc.dispatchEvent(new CustomEvent(nom, { detail }));
    const rappels = [...section.querySelectorAll('.piece-cases')].map((racine) => groupe(racine, racine.dataset.reglage === '1'
        ? (i) => dire('piece:reglage', { valeur: seuils[i], etape: i })
        : (i) => dire('piece:second', { cas: i })));
    const rappeler = () => rappels.forEach((r) => r());
    if (bloc.dataset.signature === 'prete') {
        rappeler();
        return;
    }
    const guet = new MutationObserver(() => {
        if (bloc.dataset.signature !== 'prete') return;
        guet.disconnect();
        rappeler();
    });
    guet.observe(bloc, { attributes: true, attributeFilter: ['data-signature'] });
}

export function initCases() {
    document.querySelectorAll('[data-section="signaturePiece"][data-commande]').forEach(monter);
}
