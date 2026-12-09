import { useState } from 'react';

import { announce } from '@/lib/announce';

/**
 * Like `useState<string | null>`, but every error you set is also read out by the screen
 * reader, even when it's the same message as last time. A red line of text on its own is
 * silent to someone who can't see it.
 */
export function useAnnouncedError() {
  const [error, setErrorState] = useState<string | null>(null);
  const setError = (message: string | null) => {
    setErrorState(message);
    if (message) announce(message);
  };
  return [error, setError] as const;
}
