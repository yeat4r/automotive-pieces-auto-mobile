import { useEffect, useState } from 'react';

import { AT_ONCE } from '@/lib/motion';

/**
 * Whether there was a wait to speak of. What was here all along, or as good
 * as, does not make an entrance (lib/motion `AT_ONCE`).
 */
export function useWaited(waiting: boolean): boolean {
  const [waited, setWaited] = useState(false);
  useEffect(() => {
    if (!waiting) return;
    const timer = setTimeout(() => setWaited(true), AT_ONCE);
    return () => clearTimeout(timer);
  }, [waiting]);
  return waited;
}
