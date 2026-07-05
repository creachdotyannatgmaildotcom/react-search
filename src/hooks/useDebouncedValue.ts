import { useEffect, useState } from 'react';

/**
 * Renvoie `value` avec un retard de `delayMs` millisecondes.
 * Équivalent React de l'opérateur RxJS `debounceTime`.
 */
export function useDebouncedValue<T>(value: T, delayMs: number): T {
  const [debouncedValue, setDebouncedValue] = useState(value);

  useEffect(() => {
    const timer = setTimeout(() => setDebouncedValue(value), delayMs);
    return () => clearTimeout(timer);
  }, [value, delayMs]);

  return debouncedValue;
}
