#!/usr/bin/env python3
"""preparer_demos.py : fabrique les sites de démonstration de WebExpresso à partir des sites de test.

Usage (depuis n'importe où) :  py -3 -B preparer_demos.py
Refait TOUT : supprime chaque dossier <slug>/ du dépôt de démonstration, recopie le `site/` du test source, puis applique
les transformations (bandeau de démonstration, pas d'indexation, numéros et courriels fictifs, formulaires sans envoi,
pages juridiques remplacées, chemins relatifs). Les sources ne sont jamais modifiées.
"""
from __future__ import annotations

import json
import re
import shutil
import sys
from pathlib import Path

sys.dont_write_bytecode = True
if hasattr(sys.stdout, "reconfigure"):
    sys.stdout.reconfigure(encoding="utf-8")

RACINE = Path(__file__).resolve().parent.parent            # .../Technique/webexpresso-demos
TESTS = RACINE.parent / "Phase 2 _ Template et master prompt" / "tests_personnalisation"
RETOUR = "https://webexpresso.fr/exemples.html"
MENTIONS = "https://webexpresso.fr/mentions-legales.html"

# slug -> (dossier test, {ancien numéro (10 chiffres) -> nouveau numéro réservé ARCEP})
SITES = {
    "haute-cabane": ("test_26", {}),
    "passe-sud": ("test_27", {}),
    "ecurie-des-brumes": ("test_30", {}),
    "maison-garance": ("test_25", {"0500000025": "0536491825"}),   # Bordeaux : 05 36 49 xx xx
    "atelier-vautrin": ("test_17", {"0325314872": "0353014872"}),  # Haute-Marne : 03 53 01 xx xx
    "jardins-d-orsel": ("test_29", {}),  # Nantes : déjà 02 61 91 xx xx (plage de fiction)
    "patisserie-ombeline": ("test_31", {}),  # Strasbourg : déjà 03 53 01 xx xx (plage de fiction)
}
# numéros valables partout (exemple dans un champ, numéro de repli)
NUMEROS_COMMUNS = {"0612345678": "0639980012", "0100000000": "0199000000"}

# fichiers non repris (inutiles en ligne, ou propres à d'autres hébergeurs)
IGNORES = {".htaccess", "_headers", "sitemap.xml", "GENERATION.json", "README.md", ".gitkeep"}
EXT_TEXTE = {".html", ".js", ".json", ".css", ".svg", ".txt", ".webmanifest", ".xml"}
MESSAGE_DEMO = "Ceci est un site de démonstration : aucun message n'est envoyé."


# ---------------------------------------------------------------------------------------------------------------- numéros
def variantes(chiffres: str, nouveau: str) -> list[tuple[re.Pattern, str]]:
    """Toutes les écritures d'un numéro à 10 chiffres, chacune remplacée par la même écriture du nouveau."""
    def paires(n): return [n[i:i + 2] for i in range(0, 10, 2)]
    def formes(n):
        p = paires(n)
        return [
            " ".join(p),                       # 04 65 71 22 40
            "\u00a0".join(p),                  # espaces insécables
            ".".join(p),                       # 04.65.71.22.40
            "-".join(p),                       # 04-65-71-22-40
            n,                                 # 0465712240
            "+33" + n[1:],                     # +33465712240
            "+33 " + n[1] + " " + " ".join(paires(n[2:])),  # +33 4 65 71 22 40
            "0033" + n[1:],
        ]
    return [(re.compile(re.escape(a)), b) for a, b in zip(formes(chiffres), formes(nouveau))]


def regles_telephone(extra: dict[str, str]) -> list[tuple[re.Pattern, str]]:
    regles = []
    for ancien, nouveau in {**NUMEROS_COMMUNS, **extra}.items():
        regles += variantes(ancien, nouveau)
    # « +33 1 00 00 00 00 » (écriture internationale d'un numéro de repli)
    regles.append((re.compile(r"\+33 1 00 00 00 00"), "+33 1 99 00 00 00"))
    return regles


# ---------------------------------------------------------------------------------------------------------------- courriels
COURRIEL = re.compile(r"\b([A-Za-z0-9._%+-]+)@([A-Za-z0-9-]+(?:\.[A-Za-z0-9-]+)*\.[A-Za-z]{2,})\b")


def courriel_fictif(m: re.Match) -> str:
    if m.group(2).lower() == "example.com":
        return m.group(0)
    if re.search(r"\.(png|jpe?g|webp|avif|gif|svg)$", m.group(2), re.I):  # fichier « @2x.webp »
        return m.group(0)
    return f"{m.group(1)}@example.com"


# ---------------------------------------------------------------------------------------------------------------- bandeau, fichiers communs
BANDEAU = (
    '<div class="demo-banner" role="region" aria-label="Site de démonstration">'
    '<p class="demo-banner-texte"><span class="demo-long">Site de démonstration réalisé par WebExpresso. '
    'Cette entreprise est imaginaire.</span><span class="demo-court">Site de démonstration · entreprise imaginaire</span></p>'
    f'<a class="demo-banner-lien" href="{RETOUR}">Retour à WebExpresso</a></div>'
)

DEMO_CSS = """/* Bandeau de démonstration WebExpresso : fixe en haut, repousse la barre de menu et la page de sa hauteur. */
:root { --demo-h: 36px; }
body { padding-top: var(--demo-h); }
html { scroll-padding-top: var(--demo-h); }
.demo-banner {
  position: fixed; top: 0; left: 0; right: 0; z-index: 1100; height: var(--demo-h); box-sizing: border-box;
  display: flex; align-items: center; justify-content: center; gap: 0.25rem 1.25rem;
  padding: 0 max(12px, env(safe-area-inset-left, 0px)) 0 max(12px, env(safe-area-inset-right, 0px));
  background: var(--color-surface, #1c1c1c); color: var(--color-text-main, #f2f2f2);
  border-bottom: 1px solid var(--color-border, rgba(128, 128, 128, 0.35));
  font-family: var(--font-body, system-ui, sans-serif); font-size: 0.75rem; line-height: 1.2; letter-spacing: 0.01em; text-align: center;
}
.demo-banner p { margin: 0; }
.demo-court { display: none; }
.demo-banner-lien {
  display: inline-flex; align-items: center; height: 100%; white-space: nowrap; color: var(--color-accent, currentColor);
  text-decoration: underline; text-underline-offset: 3px; text-decoration-thickness: 1px; font-weight: 600;
}
.demo-banner-lien:hover, .demo-banner-lien:focus-visible { text-decoration-thickness: 2px; }
.navbar { top: var(--demo-h); }
@media (max-width: 720px) {
  :root { --demo-h: 45px; }
  .demo-long { display: none; }
  .demo-court { display: inline; }
  .demo-banner { font-size: 0.6875rem; gap: 0 0.75rem; }
}
.demo-envoi {
  margin: 1rem 0 0; padding: 0.9rem 1.1rem; border: 1px solid var(--color-accent, currentColor); border-radius: 4px;
  background: var(--color-surface, transparent); color: var(--color-text-main, inherit); font-size: 0.95rem; line-height: 1.5;
}
.demo-envoi[hidden] { display: none; }
"""

DEMO_JS = """/* Site de démonstration WebExpresso : aucun envoi réseau. Un formulaire valide affiche un message au lieu de partir. */
(function () {
  var TEXTE = "%s";
  function message(form) {
    var zone = form.parentNode.querySelector('.demo-envoi');
    if (!zone) {
      zone = document.createElement('p');
      zone.className = 'demo-envoi';
      zone.setAttribute('role', 'status');
      zone.setAttribute('tabindex', '-1');
      form.insertAdjacentElement('afterend', zone);
    }
    zone.textContent = TEXTE;
    zone.hidden = false;
    zone.focus({ preventScroll: false });
  }
  window.WX_DEMO_ENVOI = message;
  // Filet de sécurité : un envoi que personne n'a retenu (formulaire valide) est bloqué ici.
  document.addEventListener('submit', function (e) {
    if (e.defaultPrevented) return;
    e.preventDefault();
    message(e.target);
  });
})();
""" % MESSAGE_DEMO.replace('"', '\\"')

ROBOTS_TXT = "User-agent: *\nDisallow: /\n"

TEXTE_JURIDIQUE = {
    "mentions": (
        "Mentions légales",
        ["Ce site est un site de démonstration réalisé par WebExpresso. L'entreprise présentée, son nom, son adresse, ses "
         "coordonnées, ses tarifs, ses photos et ses avis sont imaginaires : ils n'existent pas et ne désignent aucune "
         "personne ni aucune entreprise réelle.",
         f'Les informations légales de WebExpresso, éditeur de cette démonstration, sont sur <a href="{MENTIONS}">webexpresso.fr/mentions-legales.html</a>.'],
    ),
    "confidentialite": (
        "Politique de confidentialité",
        ["Ce site de démonstration ne collecte aucune donnée : le formulaire n'envoie rien, aucun cookie n'est déposé et aucun "
         "service de mesure d'audience n'est utilisé."],
    ),
    "conditions": (
        "Conditions",
        ["Aucune prestation n'est vendue sur ce site : l'entreprise est imaginaire et rien ne peut y être commandé ni réservé."],
    ),
    "accessibilite": (
        "Accessibilité",
        ["Cette page est un exemple de site réalisé par WebExpresso. Aucune déclaration d'accessibilité ne s'applique à une "
         "entreprise imaginaire."],
    ),
}


# ---------------------------------------------------------------------------------------------------------------- HTML
def bloc_equilibre(html: str, debut: int) -> int:
    """Index juste après le </div> qui ferme le <div> ouvert à `debut`."""
    profondeur = 0
    for m in re.finditer(r"<div\b|</div>", html[debut:]):
        profondeur += 1 if m.group(0) != "</div>" else -1
        if profondeur == 0:
            return debut + m.end()
    raise ValueError("div non refermé")


def panneaux_juridiques(html: str) -> str:
    """Remplace le texte de chaque onglet de la fenêtre juridique par la mention de démonstration."""
    correspondances = {"mentions": "mentions", "privacy": "confidentialite", "cgu": "conditions", "accessibility": "accessibilite"}
    for cle, cle_texte in correspondances.items():
        m = re.search(r'<div id="legal-panel-%s"[^>]*>' % cle, html)
        if not m:
            continue
        fin = bloc_equilibre(html, m.start())
        titre, paragraphes = TEXTE_JURIDIQUE[cle_texte]
        interieur = f"\n<h4>{titre}</h4>\n" + "\n".join(f"<p>{p}</p>" for p in paragraphes) + "\n</div>"
        html = html[:m.end()] + interieur + html[fin:]
    return html


def page_juridique(html: str) -> str:
    """mentions-legales.html : le corps de <main> est remplacé par la mention de démonstration."""
    m = re.search(r'(<main id="contenu-juridique"[^>]*>)(.*?)(</main>)', html, re.S)
    if not m:
        raise ValueError("page juridique sans <main>")
    parties = ['\n        <h1 class="page-juridique-titre">Site de démonstration</h1>']
    for ancre, (titre, paragraphes) in TEXTE_JURIDIQUE.items():
        parties.append(
            f'\n        <section id="{ancre}" class="page-juridique-partie" aria-labelledby="titre-{ancre}">\n'
            f'            <h2 id="titre-{ancre}">{titre}</h2>\n'
            + "\n".join(f"            <p>{p}</p>" for p in paragraphes) + "\n        </section>")
    parties.append("\n    ")
    return html[:m.start(2)] + "".join(parties) + html[m.end(2):]


def transformer_html(html: str, juridique: bool) -> str:
    # données structurées : toutes retirées (aucune fausse entreprise pour les moteurs de recherche)
    html = re.sub(r'\s*<script type="application/ld\+json">.*?</script>', "", html, flags=re.S)
    # liens vers un faux domaine
    html = re.sub(r'\s*<link rel="canonical"[^>]*>', "", html)
    html = re.sub(r'\s*<meta property="og:(?:url|image)"[^>]*>', "", html)
    # la politique de sécurité de la page ne doit plus autoriser aucun envoi externe
    html = html.replace(" https://submit-form.com", "")
    # formulaire : plus d'adresse d'envoi
    html = re.sub(r'action="https://submit-form\.com/[^"]*"', 'action="#"', html)
    html = re.sub(r'(<form\b[^>]*?) method="POST"', r"\1", html)
    html = re.sub(r'\s*<input type="hidden" name="_redirect"[^>]*>', "", html)
    # mention du prestataire d'envoi (sans objet ici)
    html = re.sub(r"\s*Elles sont transmises par Formspark, prestataire technique\.", "", html)
    html = re.sub(r"\s*<p><a href=\"https://formspark\.io[^\n]*</p>", "", html)
    # panneaux juridiques / page juridique
    html = page_juridique(html) if juridique else panneaux_juridiques(html)
    # titre : on dit que c'est une démonstration
    html = re.sub(r"<title>(.*?)</title>", lambda m: f"<title>{m.group(1)} (démonstration)</title>", html, count=1, flags=re.S)
    # robots + feuille et script de démonstration
    meta = '    <meta name="robots" content="noindex, nofollow">\n'
    html = re.sub(r'(<meta name="viewport"[^>]*>\n)', lambda m: m.group(1) + meta, html, count=1)
    if meta not in html:
        raise ValueError("balise viewport introuvable")
    ajout = '    <link rel="stylesheet" href="demo/demo.css">\n    <script src="demo/demo.js" defer></script>\n</head>'
    html = html.replace("</head>", ajout, 1)
    # bandeau juste après l'ouverture du corps
    html, n = re.subn(r"(<body\b[^>]*>)", lambda m: m.group(1) + "\n    " + BANDEAU, html, count=1)
    if n != 1:
        raise ValueError("<body> introuvable")
    return html


def patcher_form_js(js: str) -> str:
    cible = "return; // le navigateur envoie le formulaire au service"
    if cible not in js:
        raise ValueError("form.js : point d'envoi introuvable")
    remplacement = (
        "// Site de démonstration : rien ne part sur Internet, un message poli s'affiche à la place.\n"
        "            evenement.preventDefault();\n"
        "            enCours = false;\n"
        "            if (bouton) { bouton.removeAttribute('aria-disabled'); bouton.removeAttribute('aria-busy'); }\n"
        "            if (window.WX_DEMO_ENVOI) window.WX_DEMO_ENVOI(form);\n"
        "            return;"
    )
    return js.replace(cible, remplacement)


# ---------------------------------------------------------------------------------------------------------------- fabrication
def est_vendor(rel: Path) -> bool:
    return "vendor" in rel.parts


def fabriquer(slug: str, test: str, extra: dict[str, str]) -> dict:
    source = TESTS / test / "site"
    dest = RACINE / slug
    if dest.exists():
        shutil.rmtree(dest)
    shutil.copytree(source, dest, ignore=lambda d, noms: [n for n in noms if n in IGNORES])
    regles = regles_telephone(extra)
    compte = {"telephones": 0, "courriels": 0}
    for f in sorted(dest.rglob("*")):
        if not f.is_file() or f.suffix.lower() not in EXT_TEXTE:
            continue
        rel = f.relative_to(dest)
        texte = f.read_text(encoding="utf-8")
        if est_vendor(rel):
            continue  # bibliothèques : jamais touchées
        original = texte
        for motif, nouveau in regles:
            texte, n = motif.subn(nouveau, texte)
            compte["telephones"] += n
        texte, n = COURRIEL.subn(courriel_fictif, texte)
        compte["courriels"] += sum(1 for m in COURRIEL.finditer(original) if m.group(2).lower() != "example.com")
        if f.suffix.lower() == ".html" and len(rel.parts) == 1:
            texte = transformer_html(texte, juridique=(f.name == "mentions-legales.html"))
        if rel.as_posix() == "js/contact/form.js":
            texte = patcher_form_js(texte)
        if texte != original:
            f.write_text(texte, encoding="utf-8", newline="")
    (dest / "demo").mkdir(exist_ok=True)
    (dest / "demo" / "demo.css").write_text(DEMO_CSS, encoding="utf-8")
    (dest / "demo" / "demo.js").write_text(DEMO_JS, encoding="utf-8")
    (dest / "robots.txt").write_text(ROBOTS_TXT, encoding="utf-8")
    return compte


def fichiers_racine() -> None:
    (RACINE / "index.html").write_text(
        '<!DOCTYPE html>\n<html lang="fr">\n<head>\n<meta charset="UTF-8">\n<meta name="robots" content="noindex, nofollow">\n'
        f'<meta http-equiv="refresh" content="0; url={RETOUR}">\n<title>Sites de démonstration WebExpresso</title>\n</head>\n'
        f'<body>\n<p><a href="{RETOUR}">Voir les sites de démonstration de WebExpresso</a></p>\n</body>\n</html>\n', encoding="utf-8")
    (RACINE / "CNAME").write_text("demos.webexpresso.fr\n", encoding="utf-8")
    (RACINE / ".nojekyll").write_text("", encoding="utf-8")
    (RACINE / "robots.txt").write_text(ROBOTS_TXT, encoding="utf-8")
    (RACINE / ".gitignore").write_text("_outils/captures/\n__pycache__/\n", encoding="utf-8")


# ---------------------------------------------------------------------------------------------------------------- contrôles
def controler(slug: str) -> list[str]:
    """Alertes : chemins absolus, restes interdits."""
    alertes = []
    dest = RACINE / slug
    absolu = re.compile(r"""(?:href|src|action|poster)=["']/(?!/)|url\(\s*["']?/(?!/)|(?:fetch|URL|import)\(\s*["']/(?!/)""")
    interdits = {
        "06 12 34 56 78": r"06 ?12 ?34 ?56 ?78", "submit-form": r"submit-form", "apiKey": r"apiKey", "sitemap": r"(?i)sitemap",
        "ld+json": r"application/ld\+json", "URL_SITE": r"URL_SITE", "formspark": r"(?i)formspark", "canonical": r'rel="canonical"',
    }
    for f in dest.rglob("*"):
        if not f.is_file() or f.suffix.lower() not in EXT_TEXTE:
            continue
        rel = f.relative_to(dest)
        if est_vendor(rel):
            continue
        t = f.read_text(encoding="utf-8")
        for m in absolu.finditer(t):
            alertes.append(f"{slug}/{rel} : chemin absolu {m.group(0)!r}")
        for nom, motif in interdits.items():
            if re.search(motif, t):
                alertes.append(f"{slug}/{rel} : reste « {nom} »")
    return alertes


def main() -> int:
    bilan = {}
    toutes = []
    for slug, (test, extra) in SITES.items():
        bilan[slug] = fabriquer(slug, test, extra)
        toutes += controler(slug)
        print(f"{slug} <- {test} : {bilan[slug]}")
    fichiers_racine()
    for a in toutes:
        print("ALERTE", a)
    print("terminé" + (" avec alertes" if toutes else " sans alerte"))
    return 1 if toutes else 0


if __name__ == "__main__":
    sys.exit(main())
