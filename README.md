# Slides

A local-first presentation editor built with React, TypeScript, Vite, and a portable `src/slides/` module. Decks and image assets are stored in IndexedDB by default. The application is installable as a PWA and can work offline after its first successful production load.

## Features

- Canvas editor for text, shapes, images, and lines, with multi-selection, drag/resize/rotate, alignment, distribution, grouping, z-order, flip, grid snapping, and object snapping.
- Rich text runs, theme-aware color and font tokens, speaker notes, slide templates, hidden slides, transitions, and click/build animations.
- Patch-based undo/redo, debounced autosave, slide thumbnails, image asset management, and cross-tab storage notifications.
- Slideshow view with keyboard/touch controls, fullscreen, wake lock where supported, laser pointer, optional presenter console, and BroadcastChannel synchronization.
- Editable `.deck` import/export with embedded image assets; PowerPoint, PDF, and PNG export adapters.
- IndexedDB and File System Access adapters behind storage interfaces.
- PWA install/update prompts, offline caching, manifest shortcuts, and file handling for `.deck` files where supported.

## Requirements

- Node.js 20.19+ (or a current Node.js 22 LTS release)
- npm 10+
- A modern browser with IndexedDB; File System Access, Wake Lock, and BroadcastChannel features are used opportunistically and have fallbacks where possible.

## Install and run

```bash
npm install
npm run dev
```

Open the local URL printed by Vite. For a production build:

```bash
npm run typecheck
npm test
npm run build
npm run preview
```

The PWA service worker is disabled in development. Test installation and offline behavior against the production preview, served from `localhost` or HTTPS.

## Project layout

```text
src/
  app/                  Host application shell, routes, providers, and PWA lifecycle
  slides/               Portable editor module; no imports from app/, ui/, or lib/
    core/               Pure TypeScript domain types, validation, migrations, geometry, history
    store/              Zustand state and editor actions
    elements/           Element registry, renderers, and type-specific inspectors
    editor/             Editor layout, canvas, slide list, toolbar, and inspector
    present/            Audience presentation and presenter console
    themes/             Theme presets and CSS resolution
    adapters/            Storage and export ports/adapters
  ui/                   Generic reusable UI primitives and design tokens
  lib/                  Small host-level helpers
```

The host imports the portable module through `src/slides/index.ts`. To embed the editor in another app, pass a `SlidesStorage` implementation and host navigation callbacks to `SlidesEditor`. The storage contract is defined in `src/slides/adapters/storage/StorageAdapter.ts`; implement that interface to use a server, REST API, or another database without changing the editor. `src/slides/adapters/export/ExportAdapter.ts` defines the export plugin contract.

## Data and compatibility

The deck schema is versioned in `src/slides/core/types.ts`. When its serialized shape changes, increment `CURRENT_SCHEMA_VERSION` and add a migration in `src/slides/core/schema.ts`. Import validates the deck and its referenced assets before saving it. `.deck` files are JSON containers with optional embedded data URLs, so exported decks are portable between devices.

The default database is named `slides-app`. To change it, edit `APP_CONFIG.storage` in `src/app/config.ts`. Browser storage can be cleared by the browser or user; use `.deck` exports for portable backups.

## PWA assets

The repository includes generated PNG/ICO icons and an editable SVG source at `public/icons/favicon.svg`. Regenerate icons after changing the SVG:

```bash
npx pwa-assets-generator
```

The app uses a system font stack, so no proprietary or separately downloaded font binary is required. Optional local WOFF2 fonts may be placed in `public/fonts/` and then registered in the stylesheets.

## Tests

Vitest covers core invariants, export serialization and ZIP creation, and the IndexedDB storage contract. `fake-indexeddb` supplies IndexedDB in the Node test environment. Browser-only presentation interactions and PWA installation still require a browser smoke test.

## Export notes

- `.deck` is the lossless editable format and embeds referenced images by default.
- PowerPoint, PDF, and PNG are presentation outputs. Unsupported effects or paint features are reported as export warnings where possible.
- Large decks and image-heavy presentations may require substantial memory during raster or PowerPoint export.

## Accessibility and browser support

The interface uses semantic controls, labels, live status announcements, and keyboard shortcuts. Reduced-motion preferences are respected in presentation playback. The File System Access API and Wake Lock API are progressive enhancements; browser support varies. Without a file picker, opening uses a standard file input and saving downloads a `.deck` file.
