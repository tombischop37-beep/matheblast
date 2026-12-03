# mathe-blast.de

Zwei kostenlose Mathe-Spiele für die Grundschule, gehostet über GitHub Pages
unter **www.mathe-blast.de** (Domain via Strato-DNS).

## Struktur

```
/index.html              Auswahl-Startseite (zwei Karten)
/blast/index.html        MatheBlast (Klasse 2–4)
/einhorn/index.html      Einhorn-Mathe (Klasse 1)
/assets/fonts/           selbst gehostete Schriften (Baloo 2, Press Start 2P, VT323)
/assets/preview/         Vorschaubilder der Startseite (blast.webp, einhorn.webp)
/sw.js                   ein Service Worker für die ganze Seite (Scope /)
/manifest.json           ein Web-App-Manifest (start_url /)
/impressum.html          Impressum (Root, von allen Seiten verlinkt)
/datenschutz.html        Datenschutz (Root, von allen Seiten verlinkt)
/icon-192.*,/icon-512.*  App-Icons (PNG + SVG)
/.well-known/assetlinks.json   Android-TWA (Play Store) – NICHT anfassen
/tools/make-previews.mjs Skript, das die Vorschaubilder neu erzeugt
```

Beide Spiele speichern ihren Fortschritt nur lokal im Browser (`localStorage`):
MatheBlast unter `matheblast_hs` / `mb_ships`, Einhorn-Mathe unter `einhornMathe_v1`.
Die MatheBlast-Highscore-„Ahnentafel" läuft über Supabase (EU).

## Vorschaubilder neu erzeugen

Die Karten-Screenshots werden automatisch aus den echten Spielen erzeugt
(Playwright, Viewport 390×844 @2x → WebP, Breite 600 px, < 80 KB):

```bash
cd tools
npm install playwright sharp
npx playwright install chromium
node make-previews.mjs
```

Ergebnis: `assets/preview/blast.webp` (eine Spielszene) und
`assets/preview/einhorn.webp` (der Einhorn-Pfad mit Luna).
Das Skript startet selbst einen kleinen Server im Projekt-Root, damit die
absoluten Pfade wie live funktionieren. **`tools/node_modules` nicht committen.**

## Service Worker

Beim Veröffentlichen einer neuen Version die Cache-Version in `sw.js`
(`CACHE_NAME`) hochzählen. Beim `activate` werden alle alten Caches gelöscht,
damit Geräte mit altem Worker nicht die alte Seite aus dem Cache zeigen.
