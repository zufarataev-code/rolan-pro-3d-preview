# Rolan Pro — 3D showroom preview (temporary)

**This is a temporary internal preview, not the live website.** It is not affiliated with a production domain. Please do not index or share widely.

The page includes `<meta name="robots" content="noindex, nofollow">` and `robots.txt` disallows all crawlers.

## Open it

Once GitHub Pages is enabled for this repo (Settings → Pages → Deploy from a branch → `gh-pages` / root):

- https://zufarataev-code.github.io/rolan-pro-3d-preview/

Until then, a working HTTPS preview of the `gh-pages` branch is:

- https://rawcdn.githack.com/zufarataev-code/rolan-pro-3d-preview/gh-pages/index.html

The first visit may show a one-time “Open the page” notice from that host, then the showroom loads.

## How to take this down

Delete this GitHub repository (`zufarataev-code/rolan-pro-3d-preview`), or disable GitHub Pages in Settings → Pages and delete the `gh-pages` branch. That removes the preview URLs.

## Run locally

    python3 -m http.server 8765
    # then open http://localhost:8765

Assets: Poly Haven (CC0). Three.js via jsDelivr CDN. A GitHub Actions workflow rebuilds the `gh-pages` branch on every push to `main`.
