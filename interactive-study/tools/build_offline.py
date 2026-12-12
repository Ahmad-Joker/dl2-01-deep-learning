"""Build a single self-contained HTML file of the Neural Odyssey site.

Inlines css/odyssey.css, data/site_data.js and every js/*.js file referenced by
index.html into dist/Neural_Odyssey_offline.html. The Google Fonts link is
dropped (the CSS falls back to system fonts), so the file works with no network.

Usage (from the interactive-study folder or anywhere):
    python tools/build_offline.py
"""
import re
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / "dist" / "Neural_Odyssey_offline.html"


def main():
    html = (ROOT / "index.html").read_text(encoding="utf-8")

    # remove the web-font links: offline means no requests at all
    html = re.sub(r'<link rel="preconnect"[^>]*>\s*', "", html)
    html = re.sub(r'<link rel="stylesheet" href="https://fonts[^>]*>\s*', "", html)

    css = (ROOT / "css" / "odyssey.css").read_text(encoding="utf-8")
    html = html.replace('<link rel="stylesheet" href="css/odyssey.css">', "<style>\n" + css + "\n</style>")

    def inline(match):
        src = match.group(1)
        code = (ROOT / src).read_text(encoding="utf-8")
        code = code.replace("</script", "<\\/script")   # never close the tag early
        return "<script>/* " + src + " */\n" + code + "\n</script>"

    html, n = re.subn(r'<script src="([^"]+)"></script>', inline, html)
    assert n >= 13, f"expected at least 13 scripts, inlined {n}"
    assert "src=\"js/" not in html and "href=\"css/" not in html

    OUT.parent.mkdir(exist_ok=True)
    OUT.write_text(html, encoding="utf-8")
    print(f"Wrote {OUT.relative_to(ROOT)} ({OUT.stat().st_size / 1024:.0f} KB, {n} scripts inlined)")


if __name__ == "__main__":
    main()
