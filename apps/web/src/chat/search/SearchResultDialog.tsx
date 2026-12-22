import { useRef, useState } from 'react';
import type { SessionClient } from '@hermes-client/protocol';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '../../components/ui/dialog';
import { Button } from '../../components/ui/button';
import { LoadingBar } from '../../components/ui/loading-bar';
import { useOverlayHistory } from '../../ui/overlay-history';
import type { Row } from '../../conversation';
import type { Hit } from './hits';

type Preview = { hit: Hit; title: string; text: string; busy: boolean };
const searchButton = '[aria-label="Search Pebble Crew"]';

/** Whether a hit opens directly or first shows its saved context. */
export function opensDirectly(hit: Hit) {
  return (
    (hit.room && (hit.kind !== 'message' || !hit.item_id)) ||
    hit.kind === 'pebble' ||
    !hit.item_id ||
    (!hit.room && (!hit.bot_id || !hit.profile))
  );
}

/** Loads a message, file or routine's context from Hermes and offers to open it. */
export function useSearchResult(client: SessionClient) {
  const [preview, setPreview] = useState<Preview | null>(null);
  const generation = useRef(0);
  function close() {
    generation.current++;
    setPreview(null);
  }
  async function show(hit: Hit, query: string) {
    const ticket = ++generation.current;
    setPreview({ hit, title: hit.title, text: '', busy: true });
    try {
      const value = await client.invoke(
        'search.context',
        hit.room
          ? {
              kind: 'room-message',
              room_id: hit.room.room_id,
              created_at: String(hit.room.created_at),
              item_id: hit.item_id,
            }
          : {
              profile: hit.profile,
              bot_id: hit.bot_id,
              kind: hit.kind,
              item_id: hit.item_id,
              query,
            },
      );
      if (ticket !== generation.current) return;
      if (
        !value ||
        typeof value !== 'object' ||
        !('title' in value) ||
        typeof value.title !== 'string' ||
        !('text' in value) ||
        typeof value.text !== 'string'
      )
        throw new Error();
      setPreview({ hit, title: value.title, text: value.text, busy: false });
    } catch {
      if (ticket === generation.current)
        setPreview({
          hit,
          title: hit.title,
          text: 'This result is no longer available. Search again to refresh it.',
          busy: false,
        });
    }
  }
  return { preview, show, close };
}

export function SearchResultDialog({
  preview,
  onClose,
  onBot,
  onRoom,
}: {
  preview: Preview | null;
  onClose: () => void;
  onBot: (profile: string, detail?: { tab: 'files' | 'routines'; id: string }) => void;
  onRoom: (room: Row) => void;
}) {
  useOverlayHistory(!!preview, onClose);
  return (
    <Dialog
      open={!!preview}
      onOpenChange={(value) => {
        if (!value) onClose();
      }}
    >
      <DialogContent
        className="product-dialog search-result"
        onCloseAutoFocus={(event) => {
          event.preventDefault();
          document.querySelector<HTMLElement>(searchButton)?.focus();
        }}
      >
        <DialogHeader>
          <DialogTitle>{preview?.title}</DialogTitle>
          <DialogDescription className="sr-only">Saved on your Hermes</DialogDescription>
        </DialogHeader>
        <LoadingBar active={preview?.busy ?? false} label="Loading search result" />
        <div className="search-result-text">{preview?.text}</div>
        <div className="form-actions">
          <Button variant="secondary" onClick={onClose}>
            Close
          </Button>
          <Button
            disabled={preview?.busy}
            onClick={() => {
              const hit = preview?.hit;
              if (!hit) return;
              onClose();
              if (hit.room) {
                onRoom(hit.room);
                return;
              }
              if (hit.profile)
                onBot(
                  hit.profile,
                  (hit.kind === 'file' || hit.kind === 'routine') && hit.item_id
                    ? { tab: hit.kind === 'file' ? 'files' : 'routines', id: hit.item_id }
                    : undefined,
                );
            }}
          >
            {preview?.hit.kind === 'file'
              ? 'Open files'
              : preview?.hit.kind === 'routine'
                ? 'Open routines'
                : 'Open conversation'}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
