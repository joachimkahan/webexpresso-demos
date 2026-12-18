#!/usr/bin/env python3
"""Vérifie, sur le serveur local (port 8150), que chaque ressource référencée par les pages de chaque site répond 200."""
import re, sys, urllib.request, urllib.error
from urllib.parse import urljoin, urldefrag
from pathlib import Path
RACINE = Path(__file__).resolve().parent.parent
BASE = "http://127.0.0.1:8150/"
mauvais = 0; vus = set()
for slug in sorted(p.name for p in RACINE.iterdir() if p.is_dir() and not p.name.startswith((".", "_"))):
    pages = [f"{slug}/index.html", f"{slug}/mentions-legales.html"]
    a_voir = list(pages)
    while a_voir:
        rel = a_voir.pop()
        url = BASE + rel
        if url in vus: continue
        vus.add(url)
        try:
            data = urllib.request.urlopen(url).read()
        except urllib.error.HTTPError as e:
            print("404/erreur", e.code, url); mauvais += 1; continue
        if not rel.endswith((".html", ".css", ".js", ".json")) or "/vendor/" in rel: continue
        t = data.decode("utf-8", "ignore")
        refs = re.findall(r"""(?:href|src|poster)=["']([^"'#][^"']*)["']""", t) if rel.endswith(".html") else []
        refs += re.findall(r"""url\(\s*["']?([^"')]+)""", t) if rel.endswith(".css") else []
        if rel.endswith(".js"):
            refs += re.findall(r"""(?:import\s*\(?|from\s+|new URL\()\s*["'](\.{1,2}/[^"']+)["']""", t)
            refs += re.findall(r"""["'](\.{0,2}/?(?:media|assets|fonts|signature)/[A-Za-z0-9_./-]+\.(?:webp|svg|json|woff2|js|glb|jpg|png))["']""", t)
        for r in refs:
            if r.startswith(("http", "data:", "mailto:", "tel:", "javascript:", "blob:")): continue
            r, _ = urldefrag(r)
            if not r: continue
            cible = urljoin(url, r.split("?")[0])
            if cible.startswith(BASE): a_voir.append(cible[len(BASE):])
print("ressources vérifiées :", len(vus), "| en erreur :", mauvais)
sys.exit(1 if mauvais else 0)
