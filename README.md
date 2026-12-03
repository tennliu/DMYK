# DMYK Redirect Service

Permanent QR landing pages hosted with GitHub Pages.

## Website QR (v1)

- Permanent URL: `https://tennliu.github.io/DMYK/web/w`
- Initial destination: `https://www.taipeiyongkang.com.tw/index.html`
- Route ID: `web/w`
- To change destination, edit `routes.json` and whitelist the destination's HTTPS hostname.
- To stop automatic navigation, set the route's `enabled` value to `false`.
- The existing printed `DMYK_TourGuide/?v=18` QR code is not affected.

### Deployment

1. GitHub → Repository Settings → Pages → Build and deployment → Deploy from a branch → `main` → `/(root)` → Save.
2. Check both `/DMYK/web/w` and `/DMYK/web/w/` from a phone. Do not print until verified.
3. After release, verify GA4 `experience_visit` with `experience_id=dmyk_website_redirect`. Client-side analytics are best effort and should not be treated as reliable unique scan counts.

### Design

The public short URL is permanent; `routes.json` holds its mutable destination. HTTPS, allowlisted hostnames, and a pinned fallback prevent open redirects. Disabling navigation leaves a clickable fallback to the official website. Static hosting uses a browser redirect, not an HTTP 302.

### Future map support

Add a new `map/w` route when the GoMap release workflow is ready; keep it independent of `web/w`.

### Testing

Run `node --test tests/redirect.test.mjs` after changes. The production Pages URL and GTM/GA4 event receipt need separate live verification.
