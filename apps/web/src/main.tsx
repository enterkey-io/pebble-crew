import { createRoot } from 'react-dom/client';
import { OwnerShell } from './OwnerShell';
import { consumeSetupLink } from './setup-link';
import { registerPwa } from './pwa';
import './ui/theme.css';
import { TooltipProvider } from './components/ui/tooltip';
import { lazy, Suspense } from 'react';
import { LoadingBar } from './components/ui/loading-bar';
import { AppearanceProvider } from './ui/AppearanceProvider';
import { loadApp, probeOwnerEntry } from './startup/owner-entry';
import { releaseLaunchFrame } from './ui/launch-frame';

const SystemWorkbench =
  import.meta.env.DEV || import.meta.env.VITE_SYSTEM_WORKBENCH === '1'
    ? lazy(() => import('./ui-lab/SystemWorkbench'))
    : null;
const workbench = SystemWorkbench !== null && window.location.pathname === '/system';
const setupProof = workbench ? '' : consumeSetupLink(window.location, window.history);
// Sign-in checks and the app chunk download start before React renders.
const entry = workbench ? undefined : probeOwnerEntry();
if (!workbench) {
  void loadApp().catch(() => undefined); // OwnerShell renders the same import and its failure.
  registerPwa();
}
createRoot(document.getElementById('root')!).render(
  <AppearanceProvider>
    <TooltipProvider>
      {workbench && SystemWorkbench ? (
        <Suspense fallback={<LoadingBar active />}>
          <SystemWorkbench />
        </Suspense>
      ) : (
        <OwnerShell setupProof={setupProof} entry={entry} />
      )}
    </TooltipProvider>
  </AppearanceProvider>,
);
releaseLaunchFrame();
