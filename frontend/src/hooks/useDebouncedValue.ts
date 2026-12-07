import { useEffect, useRef, useState } from "react";

export function useDebouncedValue<T>(
  value: T,
  delayMs: number,
  flushTrigger = 0
): T {
  const [debounced, setDebounced] = useState<T>(value);
  const prevFlushRef = useRef(flushTrigger);

  useEffect(() => {
    const shouldFlushNow =
      value === "" || flushTrigger !== prevFlushRef.current;
    prevFlushRef.current = flushTrigger;

    if (shouldFlushNow) {
      setDebounced(value);
      return;
    }

    const timer = window.setTimeout(() => {
      setDebounced(value);
    }, delayMs);

    return () => window.clearTimeout(timer);
  }, [value, delayMs, flushTrigger]);

  return debounced;
}
