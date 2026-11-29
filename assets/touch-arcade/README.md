# Touch Arcade

35 locally hosted, keyboard-free games: all 17 GH Arcade games and 18 selected Web Games games. The website, Android WebView and iOS WKWebView use the same catalog and iframe player. Desktop keeps its existing Flash default; touch devices have a separate saved shelf/style choice and start with Touch Arcade.

`manifest.json` pins both upstream commit IDs. Their MIT notices, Phaser's MIT notice and the two font OFL notices are in `licenses/` and linked from `credits.html`.

## Rebuilding GH Arcade

1. Clone the GH Arcade source and check out the commit in `manifest.json`.
2. Run `npm ci --ignore-scripts` using Node 24.
3. Copy `upstream-build.config.ts` into that checkout as `rabbit.config.ts`.
4. Replace `shared/pwa.ts` with `export function registerOffline(_page: 'hub' | 'game' = 'game'): void {}`. Rabbit Ears does not register a second service worker. Apply `gh-theme.patch` with `git apply` for theme-aware canvas menus and touch controls. Only marked UI is recolored; game pieces keep their semantic colors.
5. Run `npx vite build --config rabbit.config.ts` and copy `rabbit-dist/` to this directory's `gh/`, retaining the Rabbit Ears `gh/index.html` return bridge. Upstream pause/game-over “ARCADE” actions land there and return to the host shelf.

Web Games files are readable source in `web/`. At the pinned revision, copy the selected `index.html` files and `i18n.js`, remove analytics script tags and set `GC_SITE = ''` in `i18n.js`, then append links to `../../embed.css` and `../../embed.js` in each game head. Game logic is unchanged. Selection and original project attribution are recorded in the manifest.

`embed.js` routes embedded fullscreen requests to the parent player and prevents links from navigating within the game frame. The parent validates the frame origin and source before handling messages. Themes use the existing cabinet/remote styles, with background colors passed into the game frame. `host.css` sizes the same live iframe for browser and app fullscreen; entering/exiting does not reload a game. iPhone Safari uses an in-page viewport fallback when native fullscreen is unavailable.

No game engine, game script, font or thumbnail is loaded from a third-party host. Existing Flash shelves continue to use Ruffle and the Internet Archive.
