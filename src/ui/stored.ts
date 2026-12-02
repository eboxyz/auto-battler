import { useState } from 'react';

const PREFIX = 'taipei-battler.';

/**
 * A per-device preference kept in localStorage (e.g. battle speed). Not for run or profile data:
 * those move into the versioned save in build step 5. Storage can be unavailable, so every access
 * is guarded and the default always works.
 */
export function useStored<T>(key: string, fallback: T, valid: (v: unknown) => v is T): [T, (v: T) => void] {
  const [value, setValue] = useState<T>(() => {
    try {
      const raw = localStorage.getItem(PREFIX + key);
      if (raw !== null) {
        const parsed: unknown = JSON.parse(raw);
        if (valid(parsed)) return parsed;
      }
    } catch {
      /* storage unavailable or corrupt */
    }
    return fallback;
  });
  const set = (v: T) => {
    setValue(v);
    try {
      localStorage.setItem(PREFIX + key, JSON.stringify(v));
    } catch {
      /* storage unavailable */
    }
  };
  return [value, set];
}
