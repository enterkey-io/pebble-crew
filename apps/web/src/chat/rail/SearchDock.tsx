import { Search } from 'lucide-react';

/** The phone list's full-width floating Search field (DESIGN.md, Search dock). */
export function SearchDock({ onSearch }: { onSearch: () => void }) {
  return (
    <button
      type="button"
      className="pc-search-dock"
      aria-label="Search Pebble Crew"
      onClick={onSearch}
    >
      <Search aria-hidden="true" />
      <span>Search</span>
    </button>
  );
}
