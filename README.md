# Wikiwiki

A Chrome extension that remembers your preferred playback speed and keeps it that way, across sites, across tabs, and across the player resets that make other speed extensions silently fall back to 1x.

Set 2x once. Every video you open afterwards starts at 2x.

## Why another speed extension

Setting `playbackRate` is easy. Keeping it is not.

Most players call `video.load()` when they switch quality, recover from buffering, or re-attach a source after a tab has been in the background. Per spec, that resets `playbackRate` to `defaultPlaybackRate`: which is always `1.0` unless something sets it. Worse, that reset does **not** fire a `ratechange` event, so extensions listening for it never notice.

Wikiwiki sets `defaultPlaybackRate` as well. When the player resets, it resets *to your speed*.

## Features

- **Persistent preference**: stored in `chrome.storage.sync`, survives browser restarts and syncs across signed-in devices
- **Works everywhere**: all sites, all frames, including cross-origin embedded players
- **Survives resets**: quality switches, re-buffering, and tab switching don't drop your speed
- **Respects manual changes**: if you pick a speed inside the player's own menu, the extension backs off for that video
- **Leaves calls alone**: WebRTC media (`srcObject`) and live streams are never touched, so Meet, Zoom and WhatsApp Web behave normally
- **Quality cap**: optional ceiling on streaming resolution (2160p down to 480p). It's a ceiling, not a minimum: capped at 1080p, a 4K video plays at 1080p and a 720p one stays at 720p. Works on YouTube, hls.js and Shaka players
- **Per-tab off switch**: disable on one tab without changing your global preference
- **Idle-cheap**: no `MutationObserver`, no polling loop; costs nothing on pages without media

## Install

Not on the Chrome Web Store. Load it unpacked:

1. Clone or download this repo
2. Open `chrome://extensions`
3. Turn on **Developer mode** (top right)
4. Click **Load unpacked** and select the project folder
5. Pin the extension from the puzzle-piece menu

Works on any Chromium browser: Chrome, Edge, Brave, Opera.

## Usage

Click the icon, drag the slider or hit a preset (1x / 1.5x / 2x / 3x / 4x / 5x). That's the whole setup from then on it applies automatically.

| Control | What it does |
|---|---|
| Slider / presets | Sets your global preferred speed, from 1x to 5x |
| Max quality | Caps the streaming resolution; "No limit" leaves it to the player |
| Apply on all sites | Master switch; off means everything plays at 1x |
| Disable on this tab | Temporary, resets when the tab reloads |

The popup shows the *actual* rate of the media playing in the current tab, which may differ from your stored preference if you changed it inside the player.

## Architecture

Scripts are split across two worlds. The page world (`"world": "MAIN"`) can override the media element's own setters, which the player sees; the isolated world can read `chrome.storage`. They talk through DOM events (`vs:config`, `vs:status`, `vs:ready`).

| File | World | Responsibility |
|---|---|---|
| `lock.js` | page | Intercepts the `playbackRate` and `defaultPlaybackRate` setters so a player can't force 1x back, and tracks open shadow roots. |
| `gestures.js` | page | Decides whether a rate change came from the user or from the page. Pure logic, no `chrome.*` calls, no DOM mutation. |
| `media.js` | page | Discovers media elements and reports events. The most fragile part, isolated on purpose, this is where you look when an exotic player misbehaves. |
| `engine.js` | page | The engine. The only file that writes `playbackRate`. |
| `quality.js` | page | Caps streaming resolution, one adapter per player library (YouTube, hls.js, Shaka). Reads `maxHeight` from the same `vs:config` event as the speed. |
| `prefs.js` | isolated | Single source of truth for stored preferences. Loaded by both the content script and the popup, so key names and the 1–5 range are never duplicated. |
| `tab.js` | isolated | Per-tab enable/disable state, and the only surface the popup injects into. |
| `content.js` | isolated | Bridge. Reads preferences and tab state, sends them to the page world as `vs:config`, and forwards the page's status to the background. |
| `background.js` | service worker | Toolbar badge with the current rate: green in sync, red when the site dropped the speed, grey when off. |

`popup.js` is UI only.

### How media is discovered

No DOM scanning on mutation. Media events are captured at the `document` level (`addEventListener(..., true)`), which catches every `<video>` and `<audio>`, including elements created after page load. On a page with no media, the extension does nothing at all. This matters on SPAs like Gmail or Twitter, where a mutation-driven scan would fire hundreds of times per second.

Open shadow roots are covered by patching `Element.prototype.attachShadow`, since media events don't cross shadow boundaries. Closed shadow roots are not reachable from a content script, that's a platform limit, not an oversight.

### How manual changes are detected

If you open the player's own speed menu and pick 1x, the extension shouldn't fight you. But a player resetting the rate on its own should be corrected. Both look identical from a `ratechange` event.

`gestures.js` distinguishes them: a change only counts as yours if a trusted `pointerdown` / `keydown` / `wheel` happened in the last 800ms **and** its target sits inside the player's DOM subtree (walking up to 6 ancestors from the media element, crossing shadow boundaries through `host`). Automatic resets never carry a gesture, so they get corrected.

## Known limitations

- Closed shadow roots are invisible to content scripts
- Pre-roll ads play at your chosen speed too
- The per-tab toggle lives in memory and resets on reload
- No per-domain rules yet, a call app you want permanently excluded has to be toggled off each visit
- Audio pitch correction follows the browser default; 3x and above sound noticeably synthetic
- The quality cap only reaches YouTube, hls.js and Shaka. dash.js, Bitmovin and sites that bundle hls.js or Shaka without exposing them on `window` are not covered

## Roadmap

- [ ] Extension icons
- [ ] Keyboard shortcuts (requires a service worker)
- [x] Badge showing the current rate on the toolbar icon
- [ ] Per-domain rules and a blocklist
- [ ] `preservesPitch` toggle
- [ ] Persist the per-tab toggle via `chrome.storage.session`

## Permissions

| Permission | Why |
|---|---|
| `storage` | Saves your speed preference |
| `scripting` | Lets the popup read the real rate and toggle the current tab, in all frames |
| `activeTab` | Scopes those injections to the tab you have open |
| `webNavigation` | Clears the badge state when a tab navigates to a new page |

No network requests, no analytics, no data leaves your browser.

## License

MIT
