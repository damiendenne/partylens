import { useEffect, useState } from 'react';
import { searchAddresses } from '@/lib/addresses';

export function useAddresses(value, enabled) {
  const [results, setResults] = useState([]);
  useEffect(() => {
    if (!enabled || value.trim().length < 4) return;
    const controller = new AbortController();
    const timer = setTimeout(async () => {
      try {
        const addresses = await searchAddresses(value, 5, controller.signal);
        if (!controller.signal.aborted) setResults(addresses);
      } catch {
        // Keep manual entry usable during a network failure.
        if (!controller.signal.aborted) setResults([]);
      }
    }, 350);
    return () => {
      clearTimeout(timer);
      controller.abort();
      setResults([]);
    };
  }, [value, enabled]);
  return enabled ? results : [];
}

