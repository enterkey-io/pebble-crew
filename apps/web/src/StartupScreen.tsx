import { AgentAvatar } from './AgentAvatar';
import { Button } from './components/ui/button';
import { Swoosh } from './ui/Swoosh';

/**
 * The loading screen (DESIGN.md, Loading screen): the flat brand pebble,
 * white on black or black on white, hopping eagerly over the swoosh.
 */
export function StartupScreen({
  error,
  onRetry,
}: {
  error?: string | undefined;
  onRetry?: (() => void) | undefined;
}) {
  return (
    <main className="owner-entry startup-screen">
      <Swoosh placement="backdrop" />
      <div className="startup-progress">
        <div className="startup-pebble-stage" role="progressbar" aria-label="Opening Pebble Crew">
          <div className="startup-pebble" aria-hidden="true">
            <AgentAvatar
              id="pebble-crew"
              look={{ kind: 'shape', shape: 'pebble', color: 'iris' }}
              mood="eager"
              large
            />
          </div>
        </div>
        {error && (
          <div className="startup-error">
            <p role="alert">{error}</p>
            {onRetry && (
              <Button variant="secondary" onClick={onRetry}>
                Try again
              </Button>
            )}
          </div>
        )}
      </div>
    </main>
  );
}
