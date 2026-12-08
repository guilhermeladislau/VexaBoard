# Third-Party Notices & License Inventory

This document inventories workspace packages, vendored libraries, bundled fonts/assets, and major runtime dependencies distributed with or referenced by **VexaBoard**. Preserve this file and all referenced license files when redistributing VexaBoard.

---

## 1. Upstream & Workspace Packages

| Component | Path | License | Copyright / Attribution |
| --- | --- | --- | --- |
| OpenMAIC (upstream base) | Root (`LICENSE`) | MIT | Copyright (c) 2026 THU-MAIC |
| `@openmaic/dsl` | `packages/@openmaic/dsl` | MIT | THU-MAIC (`packages/@openmaic/dsl/LICENSE`) |
| `@openmaic/editor` | `packages/@openmaic/editor` | MIT | THU-MAIC (`packages/@openmaic/editor/LICENSE`) |
| `@openmaic/generation` | `packages/@openmaic/generation` | MIT | THU-MAIC (`packages/@openmaic/generation/LICENSE`) |
| `@openmaic/geometry` | `packages/@openmaic/geometry` | MIT | THU-MAIC (`packages/@openmaic/geometry/LICENSE`) |
| `@openmaic/importer` | `packages/@openmaic/importer` | MIT | THU-MAIC (`packages/@openmaic/importer/LICENSE`) |
| `@openmaic/renderer` | `packages/@openmaic/renderer` | MIT | THU-MAIC (`packages/@openmaic/renderer/LICENSE`) |
| `@openmaic/storage` | `packages/@openmaic/storage` | MIT | THU-MAIC (`packages/@openmaic/storage/LICENSE`) |
| `pptxgenjs` (workspace fork) | `packages/pptxgenjs` | MIT | Brent Ely & OpenMAIC contributors |
| **`mathml2omml`** | **`packages/mathml2omml`** | **LGPL-3.0-or-later** | **See Section 2 below (`packages/mathml2omml/LICENSE`)** |
| VexaBoard brand assets & additions | `public/vexaboard-*`, `app/icon.svg`, `lib/server/identity/host/*`, `docs/*` | MIT | Copyright (c) 2026 VexaBoard Contributors |

---

## 2. LGPL-3.0-or-later Compliance Notice (`packages/mathml2omml`)

VexaBoard includes the `mathml2omml` workspace package located at `packages/mathml2omml/`, licensed under the **GNU Lesser General Public License v3.0 or later (LGPL-3.0-or-later)**.

- Full license text: [`packages/mathml2omml/LICENSE`](./packages/mathml2omml/LICENSE)
- Complete corresponding source code: included directly in this repository under [`packages/mathml2omml/src/`](./packages/mathml2omml/src/) with build configuration in `packages/mathml2omml/rollup.config.js` and `packages/mathml2omml/package.json`.
- Recipients are free to inspect, modify, rebuild, and replace `packages/mathml2omml` in accordance with LGPL-3.0-or-later. If you distribute a compiled/bundled version of VexaBoard without the source tree, you must continue to provide the LGPL-3.0-or-later license text and corresponding source (or written offer) for `mathml2omml` and allow relinking/replacement of the library.

---

## 3. Fonts & Typographic Assets

### Slide Renderer Fonts (`packages/@openmaic/renderer/FONTS.md`)

`@openmaic/renderer` declares `@font-face` rules for the following cleared families (license texts are bundled under `packages/@openmaic/renderer/font-licenses/`):

- **Source Han Sans (`SourceHanSans`)** — SIL Open Font License 1.1 (© 2014–2021 Adobe, Reserved Font Name "Source Han Sans")
- **Source Han Serif (`SourceHanSerif`)** — SIL Open Font License 1.1 (© 2017–2021 Adobe, Reserved Font Name "Source Han Serif")
- **LXGW WenKai (`LXGWWenKai`)** — SIL Open Font License 1.1 (© 2021 The LXGW WenKai Project Authors)
- **ZhuQue FangSong (`ZhuQueFangSong`)** — SIL Open Font License 1.1 (© 2023 Zhejiang JadeFoci Technology Co. LTD)
- **ZcoolHappy (`ZcoolHappy`)** — ZCOOL free-use license (`packages/@openmaic/renderer/font-licenses/ZcoolHappy-LICENSE.txt`)
- **WenDingPLKaiTi (AR PL KaitiM GB)** — Arphic Public License 1999 (`packages/@openmaic/renderer/font-licenses/ARPHIC-PL.txt`)

### Application & Export Fonts

- **Inter (`@fontsource-variable/inter`)** — SIL Open Font License 1.1
- **Geist (`geist`)** — SIL Open Font License 1.1 / MIT
- **KaTeX (`katex`)** — MIT License (KaTeX fonts under SIL Open Font License 1.1)
- **Noto Sans (video export subsets)** — SIL Open Font License 1.1

---

## 4. Vendored Runtime Assets, Icons & Key Dependencies

- **Icons (`lucide-react`)** — ISC License
- **Code Editor (Monaco Editor, generated into `public/code-editor/` at build/prepare time)** — MIT License (Microsoft Corporation)
- **Pi Agent Runtime (`@earendil-works/pi-ai`, `@earendil-works/pi-agent-core`)** — see `lib/agent/VENDOR.md`
- **Next.js (`next`), React (`react`, `react-dom`), Zod (`zod`), Jose (`jose`), i18next (`i18next`), node-postgres (`pg`), Zustand (`zustand`), Tailwind CSS (`tailwindcss`)** — MIT License
- **Sharp (`sharp`)** — Apache-2.0 License (libvips under LGPL-3.0-or-later; dynamically loaded native libraries)
- **`@napi-rs/canvas`** — MIT License

For a full machine-readable license audit of all installed npm dependencies, run `pnpm licenses list` from a clean checkout.
