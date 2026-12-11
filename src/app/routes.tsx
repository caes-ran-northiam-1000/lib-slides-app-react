import { lazy, Suspense, useEffect, useState, type ReactNode } from 'react';
import {
  createBrowserRouter,
  Link,
  Outlet,
  useNavigate,
  useParams,
  useSearchParams,
} from 'react-router-dom';
import { APP_CONFIG } from './config';
import { useTheme } from './providers';

/*
 * The slides module is the only thing imported from outside this shell,
 * and only through its public index. Names below are the assumed public API.
 */
import { createIndexedDbStorage } from '../slides';

const SlidesEditor = lazy(() =>
  import('../slides').then((m) => ({ default: m.SlidesEditor })),
);
const SlidesPresent = lazy(() =>
  import('../slides').then((m) => ({ default: m.SlidesPresent })),
);
const SlidesPresenterConsole = lazy(() =>
  import('../slides').then((m) => ({ default: m.SlidesPresenterConsole })),
);
const SlidesDeckList = lazy(() =>
  import('../slides').then((m) => ({ default: m.SlidesDeckList })),
);

/* One shared storage adapter for the whole app. Swap this line for REST/Firebase. */
const storage = createIndexedDbStorage({
  dbName: APP_CONFIG.storage.dbName,
  version: APP_CONFIG.storage.dbVersion,
});

function Loading() {
  return (
    <div className="route-loading" role="status" aria-label="Loading">
      Loading…
    </div>
  );
}

function Lazy({ children }: { children: ReactNode }) {
  return <Suspense fallback={<Loading />}>{children}</Suspense>;
}

/* ---------- Layouts ---------- */

function RootLayout() {
  return (
    <div className="app-root">
      <Outlet />
    </div>
  );
}

function HomeHeader() {
  const { mode, setMode } = useTheme();
  return (
    <header className="home-header">
      <h1>{APP_CONFIG.name}</h1>
      <select
        aria-label="Theme"
        value={mode}
        onChange={(e) => setMode(e.target.value as typeof mode)}
      >
        <option value="system">System</option>
        <option value="light">Light</option>
        <option value="dark">Dark</option>
      </select>
    </header>
  );
}

/* ---------- Pages ---------- */

function HomePage() {
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const autoCreate = params.get('new') === '1'; // from the manifest shortcut

  return (
    <>
      <HomeHeader />
      <Lazy>
        <SlidesDeckList
          storage={storage}
          autoCreate={autoCreate}
          onOpen={(id: string) => navigate(APP_CONFIG.routes.editor(id))}
          onPresent={(id: string) => navigate(APP_CONFIG.routes.present(id))}
        />
      </Lazy>
    </>
  );
}

function EditorPage() {
  const { deckId = '' } = useParams();
  const navigate = useNavigate();
  useEffect(() => {
    try {
      localStorage.setItem(APP_CONFIG.storage.lastDeckKey, deckId);
    } catch {
      /* storage can be unavailable in private contexts */
    }
  }, [deckId]);

  return (
    <Lazy>
      <SlidesEditor
        key={deckId}
        deckId={deckId}
        storage={storage}
        autosaveMs={APP_CONFIG.autosaveDebounceMs}
        features={{
          exportPptx: APP_CONFIG.features.exportPptx,
          exportPdf: APP_CONFIG.features.exportPdf,
          fileSystemAccess: APP_CONFIG.features.fileSystemAccess,
        }}
        onExit={() => navigate(APP_CONFIG.routes.home)}
        onPresent={(slide: number) => navigate(APP_CONFIG.routes.present(deckId, slide))}
        onOpenDeck={(id: string) => navigate(APP_CONFIG.routes.editor(id))}
      />
    </Lazy>
  );
}

function PresentPage() {
  const { deckId = '' } = useParams();
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const startAt = Number(params.get('slide') ?? 0) || 0;

  return (
    <Lazy>
      <SlidesPresent
        deckId={deckId}
        storage={storage}
        startAt={startAt}
        presenterUrl={withBase(APP_CONFIG.routes.presenter(deckId))}
        onExit={() => navigate(APP_CONFIG.routes.editor(deckId))}
      />
    </Lazy>
  );
}

function PresenterPage() {
  const { deckId = '' } = useParams();
  if (!APP_CONFIG.features.presenterConsole) return <NotFound />;
  return (
    <Lazy>
      <SlidesPresenterConsole
        deckId={deckId}
        storage={storage}
        audienceUrl={withBase(APP_CONFIG.routes.present(deckId))}
      />
    </Lazy>
  );
}

/** Target of the manifest `file_handlers` entry: opens a .deck file from the OS. */
function OpenFilePage() {
  const navigate = useNavigate();
  const [message, setMessage] = useState('Waiting for a file…');

  useEffect(() => {
    const launchQueue = (window as unknown as {
      launchQueue?: { setConsumer(cb: (p: { files: FileSystemFileHandle[] }) => void): void };
    }).launchQueue;

    if (!launchQueue) {
      setMessage('Open a .deck file from the app using Import deck.');
      return;
    }

    launchQueue.setConsumer(async ({ files }) => {
      const handle = files[0];
      if (!handle) {
        navigate(APP_CONFIG.routes.home, { replace: true });
        return;
      }
      try {
        const file = await handle.getFile();
        const id = await storage.importJson(await file.text());
        navigate(APP_CONFIG.routes.editor(id), { replace: true });
      } catch (cause) {
        setMessage(cause instanceof Error ? cause.message : 'Could not open the selected deck file.');
      }
    });
  }, [navigate]);

  return <div className="route-loading" role="status">{message}</div>;
}

function NotFound() {
  return (
    <div className="not-found">
      <h1>Page not found</h1>
      <Link to={APP_CONFIG.routes.home}>Back to decks</Link>
    </div>
  );
}

/* ---------- Router ---------- */

export const router = createBrowserRouter(
  [
    {
      element: <RootLayout />,
      children: [
        { path: '/', element: <HomePage /> },
        { path: '/deck/:deckId', element: <EditorPage /> },
        { path: '/present/:deckId', element: <PresentPage /> },
        { path: '/presenter/:deckId', element: <PresenterPage /> },
        { path: '/open', element: <OpenFilePage /> },
        { path: '*', element: <NotFound /> },
      ],
    },
  ],
  { basename: import.meta.env.BASE_URL.replace(/\/$/, '') || undefined },
);

/** Prefix an internal path with the Vite base path for popup windows. */
const withBase = (path: string) => `${import.meta.env.BASE_URL.replace(/\/$/, '')}${path}`;
