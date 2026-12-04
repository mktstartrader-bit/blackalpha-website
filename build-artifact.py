#!/usr/bin/env python3
"""
Bundle index.html into a single self-contained file for hosting where external
requests are blocked (Claude Artifacts, email, offline review).

Inlines the Archivo variable woff2 (latin) as an @font-face data URI and every local image
as a base64 data URI, then strips the document shell the artifact host supplies.

    python3 build-artifact.py

Fonts are cached in .fontcache/ after the first run.
"""
import base64, pathlib, re, sys, urllib.request

ROOT = pathlib.Path(__file__).parent
CACHE = ROOT / ".fontcache"
SRC = ROOT / "index.html"
OUT = ROOT / "blackalpha-redesign.artifact.html"
LIVE = "https://black-alpha-redesign.vercel.app"

# Archivo is variable on weight and width: one file covers the whole brand
# range, including the extended cuts that stand in for Aktiv Grotesk Ex.
FONT_CSS = "https://fonts.googleapis.com/css2?family=Archivo:wdth,wght@62..125,100..900&display=swap"
UA = "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0 Safari/537.36"


def fetch(url: str) -> bytes:
    req = urllib.request.Request(url, headers={"User-Agent": UA})
    return urllib.request.urlopen(req, timeout=30).read()


def font_bytes() -> bytes:
    """The latin subset of Archivo, resolved from the Google Fonts CSS."""
    CACHE.mkdir(exist_ok=True)
    hit = CACHE / "archivo.woff2"
    if not hit.exists():
        css = fetch(FONT_CSS).decode()
        block = css.split("/* latin */")[-1]
        url = re.search(r"url\((https://[^)]+\.woff2)\)", block).group(1)
        hit.write_bytes(fetch(url))
    return hit.read_bytes()


def b64(data: bytes) -> str:
    return base64.b64encode(data).decode()


def main() -> int:
    html = SRC.read_text(encoding="utf-8")

    face = (f"@font-face{{font-family:'Archivo';src:url(data:font/woff2;base64,{b64(font_bytes())}) "
            f"format('woff2');font-weight:100 900;font-stretch:62% 125%;font-style:normal;font-display:swap}}")
    # CSS and JS are external now that the site has more than one page
    css = (ROOT / "assets/css/site.css").read_text(encoding="utf-8")
    js  = (ROOT / "assets/js/site.js").read_text(encoding="utf-8")
    html = html.replace('<link rel="stylesheet" href="assets/css/site.css">',
                        f"<style>\n{css}\n</style>")
    html = html.replace('<script src="assets/js/site.js" defer></script>',
                        f"<script>\n{js}\n</script>")

    # the artifact is a single page, so cross-page links must resolve somewhere
    html = html.replace('href="/about"', f'href="{LIVE}/about"')
    html = re.sub(r'href="/#', f'href="{LIVE}/#', html)

    html = re.sub(r'<link rel="preconnect"[^>]*>\s*', "", html)
    html = re.sub(r"<!-- Production note:.*?-->\s*", "", html, flags=re.S)
    html = re.sub(r'<link href="https://fonts\.googleapis\.com[^>]*>',
                  f"<style>\n{face}\n</style>", html)

    # Responsive selection is meaningless once every candidate is one inlined
    # data URI, and these attributes would otherwise point at paths that do not
    # exist on the artifact host. Strip them; the real site keeps them.
    html = re.sub(r'\s*(?:srcset|imagesrcset|imagesizes|sizes)="[^"]*"', "", html)
    html = re.sub(r'<link rel="preload"[^>]*>\s*', "", html)

    imgs = sorted(set(re.findall(r'src="(assets/img/[^"]+)"', html)))
    for rel in imgs:
        html = html.replace(f'src="{rel}"',
                            f'src="data:image/webp;base64,{b64((ROOT / rel).read_bytes())}"')

    # the artifact host wraps content in its own <!doctype>/<html>/<head>/<body>
    for pat in (r"<!doctype html>\s*", r"</?html[^>]*>\s*", r"</?head>\s*",
                r"</?body>\s*", r"<meta[^>]*>\s*", r'<link rel="icon"[^>]*>\s*'):
        html = re.sub(pat, "", html, flags=re.I)
    html = html.replace("<title>Black Alpha | Business &amp; Growth Consultancy</title>",
                        "<title>Black Alpha Redesign</title>", 1).lstrip()

    # Only flag URLs the browser would fetch to *render* the page. A bare
    # https:// inside a comment is inert, and links out to the live site are
    # navigation the viewer chooses to follow, not a blocked subresource.
    leftovers = [
        u for u in re.findall(r'(?:src|href)\s*=\s*["\'](https?://[^"\']+)|url\((https?://[^)]+)\)', html)
        for u in u
        if u and "w3.org" not in u and not u.startswith(LIVE)
    ]
    if leftovers:
        print("external refs remain (artifact CSP will block these):", leftovers)
        return 1
    if not html.lower().startswith("<title"):
        print("title must lead the file so the host can read it")
        return 1

    OUT.write_text(html, encoding="utf-8")
    print(f"wrote {OUT.name}  {len(html.encode())/1024/1024:.2f} MB  "
          f"({len(imgs)} images + 1 font inlined)")
    return 0


if __name__ == "__main__":
    sys.exit(main())
