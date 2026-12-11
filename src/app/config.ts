const hasWindow = typeof window !== 'undefined';

export const APP_CONFIG = {
  name: 'Slides',
  shortName: 'Slides',
  version: import.meta.env.VITE_APP_VERSION ?? '1.0.0',
  storage: {
    dbName: 'slides-app',
    dbVersion: 1,
    decksStore: 'decks',
    summariesStore: 'summaries',
    assetsStore: 'assets',
    settingsKey: 'slides-app:settings',
    themeKey: 'slides-app:theme',
    lastDeckKey: 'slides-app:last-deck',
  },
  features: {
    installPrompt: true,
    presenterConsole: true,
    fileSystemAccess: hasWindow && 'showSaveFilePicker' in window && 'showOpenFilePicker' in window,
    exportPptx: true,
    exportPdf: true,
    autosave: true,
  },
  autosaveDebounceMs: 800,
  pwa: {
    updateCheckIntervalMs: 60 * 60 * 1000,
  },
  routes: {
    home: '/',
    editor: (id: string) => `/deck/${encodeURIComponent(id)}`,
    present: (id: string, slide = 0) => `/present/${encodeURIComponent(id)}?slide=${Math.max(0, Math.floor(slide))}`,
    presenter: (id: string) => `/presenter/${encodeURIComponent(id)}`,
    open: '/open',
  },
} as const;

export type AppConfig = typeof APP_CONFIG;
