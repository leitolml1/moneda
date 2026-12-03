import { useEffect, useRef, useState } from 'react';
import type { RefObject } from 'react';

export interface CommandPaletteState {
  open: boolean;
  query: string;
  inputRef: RefObject<HTMLInputElement | null>;
  openPalette: () => void;
  closePalette: () => void;
  setQuery: (query: string) => void;
}

export function useCommandPalette(): CommandPaletteState {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const inputRef = useRef<HTMLInputElement | null>(null);

  const openPalette = () => setOpen(true);
  const closePalette = () => {
    setOpen(false);
    setQuery('');
  };

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault();
        setOpen(true);
      } else if (event.key === 'Escape') {
        setOpen(false);
        setQuery('');
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  useEffect(() => {
    if (open) inputRef.current?.focus();
  }, [open]);

  return { open, query, inputRef, openPalette, closePalette, setQuery };
}
