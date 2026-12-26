# STEM Echelon

Interactive website for **STEM Echelon**, a student-led Tech Club at PW Institute of Innovation exploring science, technology, engineering, and mathematics through hands-on projects, events, and publications.

## Website Structure

Primary header navigation: **Overview**, **The Lab**, **Library**, **About Us**, plus the **Studio Light / Carbon Dark** theme toggle and **Index** menu.

### Physical 3D Library (5 Volumes)

| Vol. | Chapter | Route |
| --- | --- | --- |
| 01 | About STEM Echelon | `#/about` |
| 02 | The Echelon Edit | `#/edit` |
| 03 | Projects & Achievements | `#/showcase` |
| 04 | STEM Universe | `#/stem` |
| 05 | Contact & Feedback | `#/contact` |

Additional routes:

- **Homepage & SE-01 Processor** (`#/`) — persistent 3D microprocessor scroll journey.
- **The Lab & Events** (`#/lab`, `#/events`) — interactive workstations and Annual Event Clock.
- **Admin Studio** (`#/admin`) — local preview content-management workspace.

## Tech Stack

- **Three.js** — 3D homepage microprocessor, interactive lab, and 5-volume library shelf
- **GSAP + ScrollTrigger** — scroll choreography and transitions
- **esbuild** — bundles `src/main.js` and `assets/instrument.glb` into `echelon.js`
- **Firebase JS SDK** — optional cloud auth/publishing integration (currently disabled in `config.js`)
- **Typography** — locally bundled Google Sans & Google Sans Code
- **Themes** — Studio Light & Carbon Dark CSS custom properties

## Local Setup

Requirements: Node.js (LTS) with npm, and Python 3 for the local static preview server.

```sh
npm ci
npm run build
npm start
```

Open `http://127.0.0.1:8000/`. Hash routes work without server rewrites.

- `npm run build` compiles `src/` into `echelon.js` (loaded directly by `index.html`).
- `npm start` serves the project folder on `127.0.0.1:8000`.

## Project Layout

| Path | Purpose |
| --- | --- |
| `index.html` | App shell, global header, theme bootstrap, and book-opening overlay |
| `style.css` | Studio Light / Carbon Dark tokens, local fonts, and all route styles |
| `config.js` | Optional public Firebase settings and seed entries (`firebase: null` by default) |
| `echelon.js` | Built production bundle loaded by `index.html` (rebuild after editing `src/`) |
| `firestore.rules` | Firestore security rules for optional future cloud publishing |
| `src/` | Active modular ES source files (`main.js`, `scene.js`, `data.js`, route views) |
| `assets/` | SVG club badge and PW IOI wordmarks, lab backdrop, `instrument.glb`, local fonts, demo achievement photos, and licences |
| `tools/` | Blender Python source scripts for the lab backdrop and 3D instrument |

## Feedback Integration

**Contact & Feedback (`#/contact`)** embeds STEM Echelon's published Google Form directly in a responsive iframe, with a fallback **Open Form Directly ↗** link. Responses are handled natively by Google Forms; no private response sheet URLs or credentials are stored in this repository.

## Admin Studio

`#/admin` provides a minimal full-width interface for managing homepage copy, club info, team profiles, events, STEM content, Echelon Edit issues, projects, achievements, media, contact details, feedback links, and settings.

In the current configuration (`config.js` has `firebase: null`), Admin Studio runs in **local preview mode** — changes are stored only in the visitor's browser and are not published to a shared backend. Do not commit private keys, service accounts, or credentials to `config.js` or this repository.

## Deployment Notes

Because `index.html` loads `config.js`, `style.css`, `echelon.js`, and `assets/` directly, any static host can serve the repository root as-is after running `npm run build` whenever `src/` changes.

## Licences

Bundled licence notices are kept in `assets/` (`Apache-2.0.txt`, `google-sans-LICENSE.txt`, `google-sans-code-LICENSE.txt`, `idb-LICENSE.txt`, `three-LICENSE.txt`). GSAP is distributed under the [GSAP Standard License](https://gsap.com/standard-license/).
