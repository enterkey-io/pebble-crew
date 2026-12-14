import { usePageTitle } from './ui/page-title';
import { Label } from './components/ui/label';
import { Form } from './components/ui/form';
import { Input } from './components/ui/input';
import { Button } from './components/ui/button';
import { lazy, Suspense, useEffect, useId, useRef, useState } from 'react';
import { useAppViewport } from './ui/viewport';
import { StartupScreen } from './StartupScreen';
import { EntryShell } from './ui/EntryShell';
import { ownerRequest, OwnerRequestError } from './owner-request';
import { OwnerPhotoProvider, sessionName, sessionPhoto } from './OwnerPhoto';
import { clearSavedDrafts } from './chat/drafts';
import { Disclosure } from './components/ui/disclosure';
import { Alert, AlertDescription } from './components/ui/alert';
import type { SessionTicket } from './connection/session';
import { FirstTicket, loadApp, probeOwnerEntry } from './startup/owner-entry';
import type { OwnerEntry } from './startup/owner-entry';

const App = lazy(() => loadApp().then((module) => ({ default: module.App })));

export interface OwnerConnection {
  ticket: (
    signal?: AbortSignal,
  ) => Promise<{ ticket: string; bridgeUrl: string; expiresIn?: number }>;
  logout: () => Promise<void>;
}
function requestTicket(signal?: AbortSignal) {
  return ownerRequest('/api/hermes/ticket', {}, signal) as Promise<SessionTicket>;
}

export function OwnerShell({
  setupProof = '',
  entry,
}: { setupProof?: string; entry?: Promise<OwnerEntry> | undefined } = {}) {
  useAppViewport();
  const [mode, setMode] = useState<
    'loading' | 'preview' | 'setup' | 'login' | 'ready' | 'unavailable'
  >('loading');
  usePageTitle(
    mode === 'ready' || mode === 'preview'
      ? undefined
      : mode === 'setup'
        ? 'Create admin login'
        : mode === 'login'
          ? 'Sign in'
          : '',
  );
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [confirmation, setConfirmation] = useState('');
  const [proof, setProof] = useState(setupProof);
  const usingSetupLink = Boolean(setupProof);
  const [error, setError] = useState('');
  const errorId = useId();
  const [image, setImage] = useState<string | null>(null);
  const [name, setName] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const firstTicket = useRef<FirstTicket | undefined>(undefined);
  const [initialEntry] = useState(() => entry ?? probeOwnerEntry());
  function enter(next: OwnerEntry) {
    // Fetch the bridge ticket while the app chunk is still loading.
    if (next.mode === 'ready') firstTicket.current = new FirstTicket(() => requestTicket());
    setImage(next.image);
    setName(next.name);
    setMode(next.mode);
  }
  function check(probe = probeOwnerEntry()) {
    setMode('loading');
    void probe.then(enter);
  }
  useEffect(() => {
    void initialEntry.then(enter);
  }, [initialEntry]);
  async function submit(event: React.FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError('');
    try {
      if (mode === 'setup') {
        if (password !== confirmation) throw new Error('The passwords don’t match.');
        await ownerRequest('/api/bootstrap', { username, password, proof });
        setProof('');
      }
      const signedIn = await ownerRequest('/api/auth/sign-in/username', {
        username,
        password,
        rememberMe: true,
      });
      setImage(sessionPhoto(signedIn));
      setName(sessionName(signedIn));
      setPassword('');
      setConfirmation('');
      setMode('ready');
    } catch (e) {
      if (mode === 'login' && e instanceof OwnerRequestError && e.status === 401) {
        setError('Incorrect username or password.');
      } else if (mode === 'login' && (!(e instanceof OwnerRequestError) || e.status >= 500)) {
        setError('Couldn’t sign in. Try again in a moment.');
      } else {
        setError(e instanceof Error ? e.message : 'Could not sign in.');
      }
    } finally {
      setBusy(false);
    }
  }
  if (mode === 'preview')
    return (
      <Suspense fallback={<StartupScreen />}>
        <App />
      </Suspense>
    );
  if (mode === 'loading') return <StartupScreen />;
  if (mode === 'ready')
    return (
      <OwnerPhotoProvider image={image} name={name} onUnauthorized={() => setMode('login')}>
        <Suspense fallback={<StartupScreen />}>
          <App
            owner={{
              ticket: async (signal) => {
                try {
                  return await (firstTicket.current?.take() ?? requestTicket(signal));
                } catch (error) {
                  if (error instanceof OwnerRequestError && error.status === 401) setMode('login');
                  throw error;
                }
              },
              logout: async () => {
                await ownerRequest('/api/auth/sign-out', {});
                clearSavedDrafts();
                setMode('login');
              },
            }}
          />
        </Suspense>
      </OwnerPhotoProvider>
    );
  return (
    <EntryShell>
      <div className="owner-card">
        <h1>
          {mode === 'setup'
            ? 'Create your login'
            : mode === 'unavailable'
              ? 'Unable to connect'
              : 'Sign in'}
        </h1>
        {mode === 'unavailable' ? (
          <>
            <p>The app isn’t responding. Try again in a moment.</p>
            <Button variant="secondary" onClick={() => check()}>
              Try again
            </Button>
          </>
        ) : (
          <>
            {mode === 'setup' && !usingSetupLink && (
              <p>Open your private setup link to continue.</p>
            )}
            <Form onSubmit={(e) => void submit(e)}>
              {mode === 'setup' && !usingSetupLink && (
                <Label layout="stacked">
                  Private setup code
                  <Input
                    required
                    autoComplete="off"
                    value={proof}
                    onChange={(e) => setProof(e.target.value.trim())}
                  />
                </Label>
              )}
              <Label layout="stacked">
                Username
                <Input
                  required
                  autoComplete="username"
                  minLength={3}
                  maxLength={32}
                  pattern="[A-Za-z0-9_]+"
                  title="3–32 letters, numbers or underscores"
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                />
              </Label>
              <Label layout="stacked">
                Password
                <Input
                  required
                  type="password"
                  autoComplete={mode === 'setup' ? 'new-password' : 'current-password'}
                  minLength={mode === 'setup' ? 12 : 1}
                  {...(mode === 'setup' ? { placeholder: 'At least 12 characters' } : {})}
                  maxLength={128}
                  value={password}
                  aria-describedby={error ? errorId : undefined}
                  onChange={(e) => setPassword(e.target.value)}
                />
              </Label>
              {mode === 'setup' && (
                <Label layout="stacked">
                  Confirm password
                  <Input
                    required
                    type="password"
                    autoComplete="new-password"
                    value={confirmation}
                    onChange={(e) => setConfirmation(e.target.value)}
                  />
                </Label>
              )}
              {error && (
                <Alert variant="destructive">
                  <AlertDescription id={errorId}>{error}</AlertDescription>
                </Alert>
              )}
              <Button variant="default" className="primary" disabled={busy}>
                {busy ? 'Please wait…' : mode === 'setup' ? 'Create login' : 'Sign in'}
              </Button>
            </Form>
            {mode === 'login' && (
              <Disclosure title="Forgot your password?">
                <p>Ask your Hermes agent to reset your login.</p>
              </Disclosure>
            )}
          </>
        )}
      </div>
    </EntryShell>
  );
}
