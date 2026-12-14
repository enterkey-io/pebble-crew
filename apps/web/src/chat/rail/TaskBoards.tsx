import { PanelsTopLeft, Target } from 'lucide-react';
import type { WorkCatalog } from '@hermes-client/protocol';
import { NavigationItem } from '../../ui/NavigationItem';

/** The Tasks area of the sidebar: Plans and each project board. */
export function TaskBoards({
  catalog,
  selectedBoard,
  onBoard,
}: {
  catalog: WorkCatalog | undefined;
  selectedBoard: string;
  onBoard: (board: string) => void;
}) {
  return (
    <nav aria-label="Project boards" className="grid content-start gap-1">
      {catalog?.capabilities.plans && (
        <NavigationItem
          className="min-h-12 px-3 mb-3 max-md:min-h-12"
          title="Plans"
          media={<Target className="size-4 text-muted-foreground" />}
          aria-current={selectedBoard === '$plans' ? 'page' : undefined}
          onClick={() => onBoard('$plans')}
        />
      )}
      {catalog?.boards.map((board) => (
        <NavigationItem
          key={board.slug}
          className="min-h-12 px-3 max-md:min-h-12"
          title={board.name}
          media={<PanelsTopLeft className="size-4 text-muted-foreground" />}
          aria-current={board.slug === selectedBoard ? 'page' : undefined}
          onClick={() => onBoard(board.slug)}
          action={board.count > 0 ? <span className="text-xs">{board.count}</span> : undefined}
        />
      ))}
    </nav>
  );
}
