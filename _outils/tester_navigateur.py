#!/usr/bin/env python3
"""Test navigateur des sites de démonstration (serveur local port 8150 requis) : console, requêtes en échec,
requêtes hors du site, bandeau, formulaire (aucun envoi). Chrome sous le verrou commun du projet."""
import json, sys
from pathlib import Path
sys.dont_write_bytecode = True
OUT = Path(__file__).resolve().parent.parent.parent / "Phase 2 _ Template et master prompt" / "outils"
sys.path.insert(0, str(OUT))
from capture_site import VerrouChrome  # noqa
from playwright.sync_api import sync_playwright

SLUGS = ["haute-cabane", "passe-sud", "ecurie-des-brumes", "maison-garance", "atelier-vautrin", "jardins-d-orsel", "patisserie-ombeline"]
with VerrouChrome("tester_navigateur.py"), sync_playwright() as p:
    nav = p.chromium.launch(channel="chrome", headless=True)
    for slug in SLUGS:
        for largeur in (1440, 390):
            ctx = nav.new_context(viewport={"width": largeur, "height": 900})
            page = ctx.new_page()
            erreurs, echecs, externes, posts = [], [], [], []
            page.on("console", lambda m: erreurs.append(m.text) if m.type in ("error", "warning") else None)
            page.on("pageerror", lambda e: erreurs.append("pageerror " + str(e)))
            page.on("response", lambda r: echecs.append(f"{r.status} {r.url}") if r.status >= 400 else None)
            def req(r):
                if not r.url.startswith(("http://127.0.0.1:8150/", "data:", "blob:")): externes.append(r.url)
                if r.method != "GET": posts.append(f"{r.method} {r.url}")
            page.on("request", req)
            page.goto(f"http://127.0.0.1:8150/{slug}/", wait_until="load")
            page.wait_for_timeout(2500)
            for y in range(0, 6000, 1500):
                page.mouse.wheel(0, 1500); page.wait_for_timeout(250)
            page.evaluate("window.scrollTo(0,0)")
            ban = page.locator(".demo-banner")
            vis = ban.is_visible(); box = ban.bounding_box()
            nav_box = page.locator(".navbar").bounding_box()
            canvas = page.evaluate("document.querySelectorAll('canvas').length")
            debord = page.evaluate("document.documentElement.scrollWidth - window.innerWidth")
            res = {"site": slug, "largeur": largeur, "bandeau": vis, "bandeau_h": box and round(box["height"]), "nav_top": nav_box and round(nav_box["y"]),
                   "canvas": canvas, "debordement_px": debord, "echecs": echecs, "externes": externes, "non_GET": posts, "console": erreurs[:5]}
            if largeur == 1440:
                # formulaire : remplir et envoyer
                form = page.locator("form.contact-form")
                form.scroll_into_view_if_needed()
                for nom, val in (("name", "Test Démo"), ("email", "test@example.com"), ("phone", "06 39 98 00 12"), ("message", "Bonjour, ceci est un essai.")):
                    c = page.locator(f'form.contact-form [name="{nom}"]')
                    if c.count() and c.first.is_visible(): c.first.fill(val)
                sel = page.locator('form.contact-form select[name="service"]')
                if sel.count():
                    try: sel.first.select_option(index=1, force=True)
                    except Exception: page.evaluate("(()=>{const s=document.querySelector('select[name=service]'); if(s&&s.options.length>1){s.selectedIndex=1; s.dispatchEvent(new Event('change',{bubbles:true}))}})()")
                for cb in page.locator('form.contact-form input[type=checkbox]').all():
                    try: cb.check(force=True)
                    except Exception: pass
                avant = len(posts)
                page.locator('form.contact-form button[type=submit]').first.click(force=True)
                page.wait_for_timeout(1000)
                msg = page.locator(".demo-envoi")
                res["formulaire_message"] = msg.inner_text() if msg.count() and msg.first.is_visible() else None
                res["formulaire_erreurs_champs"] = page.locator('form.contact-form [aria-invalid="true"]').count()
                res["url_apres"] = page.url
                res["non_GET"] = posts
            cap = Path(__file__).resolve().parent / "captures" / slug; cap.mkdir(parents=True, exist_ok=True)
            page.evaluate("window.scrollTo(0,0)"); page.wait_for_timeout(600)
            page.screenshot(path=str(cap / f"{slug}_{largeur}_accueil.png"))
            page.goto(f"http://127.0.0.1:8150/{slug}/mentions-legales.html", wait_until="load"); page.wait_for_timeout(500)
            page.screenshot(path=str(cap / f"{slug}_{largeur}_mentions.png"))
            print(json.dumps(res, ensure_ascii=False))
            ctx.close()
    nav.close()
