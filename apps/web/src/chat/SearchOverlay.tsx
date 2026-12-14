import { useEffect, useMemo, useState, type ReactNode } from 'react';
import type { SessionClient } from '@hermes-client/protocol';
import { MessageSquare, Users, FileText, CalendarClock, Search, X } from 'lucide-react';
import { Dialog, DialogContent, DialogTitle, DialogDescription } from '../components/ui/dialog';
import {
  Command,
  CommandInput,
  CommandList,
  CommandEmpty,
  CommandGroup,
  CommandItem,
  CommandShortcut,
} from '../components/ui/command';
import { IconButton } from '../components/ui/icon-button';
import type { Row } from '../conversation';
import { Chips } from '../ui/Chips';
import { RoleLabel } from '../ui/RoleLabel';
import { PHONE_QUERY, useMedia } from '../ui/motion';
import { useOverlayHistory } from '../ui/overlay-history';
import { matchRoster, type RosterEntry } from './search-roster';
import type { Hit } from './search/hits';
import { useContentSearch } from './search/use-content-search';
import { kindLabel, searchFilters, searchSections } from './search/sections';
import type { SearchFilter } from './search/sections';
import { SearchResultDialog, opensDirectly, useSearchResult } from './search/SearchResultDialog';

const searchButton = '[aria-label="Search Pebble Crew"]';
const icons = {
  pebble: Search,
  message: MessageSquare,
  crew: Users,
  file: FileText,
  routine: CalendarClock,
};

/**
 * Search (DESIGN.md, Search results): a ⌘K palette on desktop and a full sheet
 * with the field at the bottom on a phone. Pebbles and crews match on the device;
 * messages, files and routines come from the owner's server.
 */
export function SearchOverlay({
  open,
  onClose,
  client,
  onBot,
  onRoom,
  roster,
  rosterAvatar,
  onRoster,
}: {
  open: boolean;
  onClose: () => void;
  client: SessionClient;
  /** Pebbles and crews, matched on the device before content search. */
  roster: readonly RosterEntry[];
  rosterAvatar: (entry: RosterEntry) => ReactNode;
  onRoster: (entry: RosterEntry) => void;
  onBot: (profile: string, detail?: { tab: 'files' | 'routines'; id: string }) => void;
  onRoom: (room: Row) => void;
}) {
  const phone = useMedia(PHONE_QUERY);
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState<SearchFilter>('all');
  const { hits, busy, coverage, error } = useContentSearch(client, open, query);
  const result = useSearchResult(client);
  const matches = useMemo(() => matchRoster(roster, query), [roster, query]);
  const sections = searchSections({ filter, query, matches, roster, hits });
  // ⌘1–9 jump to the first nine pebbles listed.
  const numbered = sections.find((s) => s.kind === 'roster' && s.heading === 'Pebbles');
  const shortcuts = numbered?.kind === 'roster' ? numbered.entries.slice(0, 9) : [];
  const searching = !!query.trim() && filter !== 'pebbles' && filter !== 'crews';
  useOverlayHistory(open, onClose);
  useEffect(() => {
    if (open) {
      setQuery('');
      setFilter('all');
    }
  }, [open]);
  useEffect(() => {
    const key = (event: KeyboardEvent) => {
      if (!(event.metaKey || event.ctrlKey)) return;
      if (event.key.toLowerCase() === 'k') {
        event.preventDefault();
        if (open) onClose();
        else document.querySelector<HTMLButtonElement>(searchButton)?.click();
      }
    };
    window.addEventListener('keydown', key);
    return () => window.removeEventListener('keydown', key);
  }, [open, onClose]);
  function openEntry(entry: RosterEntry) {
    onClose();
    onRoster(entry);
  }
  function select(hit: Hit) {
    onClose();
    if (opensDirectly(hit)) {
      if (hit.room) onRoom(hit.room);
      else if (hit.profile) onBot(hit.profile);
      return;
    }
    void result.show(hit, query);
  }
  return (
    <>
      <Dialog
        open={open}
        onOpenChange={(value) => {
          if (!value) onClose();
        }}
      >
        <DialogContent
          className="pc-search"
          size="palette"
          showCloseButton={false}
          onKeyDown={(event) => {
            const index = Number(event.key) - 1;
            if ((event.metaKey || event.ctrlKey) && index >= 0 && shortcuts[index]) {
              event.preventDefault();
              openEntry(shortcuts[index]);
            }
          }}
          onCloseAutoFocus={(event) => {
            event.preventDefault();
            document.querySelector<HTMLElement>(searchButton)?.focus();
          }}
        >
          <DialogTitle className="sr-only">Search Pebble Crew</DialogTitle>
          <DialogDescription className="sr-only">
            Search on your own Hermes server.
          </DialogDescription>
          <Command shouldFilter={false} className="pc-search-command bg-transparent">
            <div className="pc-search-field">
              <CommandInput
                variant="search"
                placeholder={phone ? 'Search' : 'Search pebbles, chats, files and routines…'}
                value={query}
                onValueChange={setQuery}
              />
              <IconButton
                className="pc-search-close hidden size-13 max-md:inline-flex"
                variant="glass"
                label="Close search"
                icon={X}
                tooltip={false}
                onClick={onClose}
              />
            </div>
            <div className="pc-search-filters">
              <Chips label="Show" value={filter} options={searchFilters} onChange={setFilter} />
            </div>
            <CommandList className="pc-search-results max-h-none min-h-0 flex-1 px-3 pb-3">
              {sections.map((section) =>
                section.kind === 'roster' ? (
                  <CommandGroup heading={section.heading} key={section.heading}>
                    {section.entries.map((entry) => {
                      const number = shortcuts.indexOf(entry) + 1;
                      return (
                        <CommandItem
                          className="min-h-12 gap-3 rounded-lg px-3 py-2"
                          key={`${entry.kind}:${entry.key}`}
                          value={`${entry.kind}:${entry.key}`}
                          onSelect={() => openEntry(entry)}
                        >
                          {rosterAvatar(entry)}
                          <span className="pc-search-text pc-list-name">
                            <strong>{entry.name}</strong>{' '}
                            {entry.role && <RoleLabel>{entry.role}</RoleLabel>}
                          </span>
                          <span className="pc-search-kind">
                            {entry.kind === 'pebble' ? 'Pebble' : 'Crew'}
                          </span>
                          {number > 0 && <CommandShortcut>⌘{number}</CommandShortcut>}
                        </CommandItem>
                      );
                    })}
                  </CommandGroup>
                ) : (
                  <CommandGroup heading={section.heading} key={section.heading}>
                    {section.hits.map((hit) => {
                      const Icon = icons[hit.kind];
                      return (
                        <CommandItem
                          className="min-h-12 gap-3 rounded-lg px-3 py-2"
                          key={hit.id}
                          value={hit.id}
                          onSelect={() => select(hit)}
                        >
                          <span className="pc-search-icon">
                            <Icon />
                          </span>
                          <span className="pc-search-text">
                            <strong>{hit.title}</strong>
                            {hit.snippet && <small>{hit.snippet}</small>}
                          </span>
                          <span className="pc-search-kind">{kindLabel[hit.kind]}</span>
                        </CommandItem>
                      );
                    })}
                  </CommandGroup>
                ),
              )}
              {searching && busy ? (
                <p className="search-status" role="status">
                  Searching…
                </p>
              ) : searching && error ? (
                <p className="search-status error" role="alert">
                  {error}
                </p>
              ) : (
                !sections.length && <CommandEmpty>No results</CommandEmpty>
              )}
            </CommandList>
          </Command>
          <footer className="pc-search-footer">
            <span>{query.trim() && coverage ? coverage : 'Search stays on your server'}</span>
            <span className="pc-search-keys" aria-hidden="true">
              <kbd>↑↓</kbd> move · <kbd>↵</kbd> open · <kbd>esc</kbd>
            </span>
          </footer>
        </DialogContent>
      </Dialog>
      <SearchResultDialog
        preview={result.preview}
        onClose={result.close}
        onBot={onBot}
        onRoom={onRoom}
      />
    </>
  );
}
