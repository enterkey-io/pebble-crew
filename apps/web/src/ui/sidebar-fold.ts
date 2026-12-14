import { useState } from 'react';
import { useMedia } from './motion';

const storageKey = 'pebble-crew.sidebar-folded';
/** Below this width the desktop sidebar starts folded into the avatar rail. */
export const foldWidth = 1024;

function savedChoice(): boolean | undefined {
  try {
    const value = localStorage.getItem(storageKey);
    return value === 'true' ? true : value === 'false' ? false : undefined;
  } catch {
    return undefined;
  }
}

/**
 * Whether the desktop sidebar shows as the narrow avatar rail. A narrow window
 * folds it until the owner chooses; that choice is remembered on this device.
 */
export function useSidebarFold(phone: boolean) {
  const narrow = useMedia(`(max-width: ${foldWidth - 1}px)`);
  const [choice, setChoice] = useState(savedChoice);
  const choose = (folded: boolean) => {
    setChoice(folded);
    try {
      localStorage.setItem(storageKey, String(folded));
    } catch {
      // Folding still works for this visit without storage.
    }
  };
  return {
    folded: !phone && (choice ?? narrow),
    onFold: () => choose(true),
    onUnfold: () => choose(false),
  };
}
