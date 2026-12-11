import { RouterProvider } from 'react-router-dom';
import { router } from './app/routes';
import { useServiceWorker } from './app/pwa/registerSW';
import { useInstallPrompt } from './app/pwa/useInstallPrompt';
import { useOnlineStatus } from './app/pwa/useOnlineStatus';
import { APP_CONFIG } from './app/config';

function PwaStatus() {
  const online = useOnlineStatus();
  const { needRefresh, offlineReady, applyUpdate, dismissUpdate, dismissOfflineReady } =
    useServiceWorker();
  const { canInstall, isIos, isInstalled, promptInstall } = useInstallPrompt();
  const showIosHint = isIos && !isInstalled;

  return (
    <div className="pwa-status" aria-live="polite">
      {!online && (
        <div className="pwa-pill pwa-pill--warn" role="status">
          Offline. Changes are saved on this device.
        </div>
      )}

      {offlineReady && (
        <div className="pwa-toast" role="status">
          <span>{APP_CONFIG.name} is ready to work offline.</span>
          <button onClick={dismissOfflineReady}>OK</button>
        </div>
      )}

      {needRefresh && (
        <div className="pwa-toast" role="alert">
          <span>A new version is available.</span>
          <button onClick={() => void applyUpdate()}>Update</button>
          <button onClick={dismissUpdate}>Later</button>
        </div>
      )}

      {APP_CONFIG.features.installPrompt && canInstall && (
        <div className="pwa-toast">
          <span>Install {APP_CONFIG.name} for a faster, full-screen experience.</span>
          <button onClick={() => void promptInstall()}>Install</button>
        </div>
      )}

      {APP_CONFIG.features.installPrompt && showIosHint && (
        <div className="pwa-toast">
          <span>To install: tap Share, then “Add to Home Screen”.</span>
        </div>
      )}
    </div>
  );
}

export default function App() {
  return (
    <>
      <RouterProvider router={router} />
      <PwaStatus />
    </>
  );
}
