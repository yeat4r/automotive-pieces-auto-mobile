import { useRouter } from 'expo-router';
import { useRef } from 'react';
import type { HostInstance } from 'react-native';
import { create } from 'zustand';

import { whereIs, type Rect } from '@/lib/where';

/** The box that was pressed, for the search page to start from it. */
export const useSearchBox = create<{ from: Rect | null }>()(() => ({ from: null }));

/**
 * Every search box that is a button: where it is when it is pressed, which
 * is where the page's own field comes from (screens/search). The box that
 * was touched is then the one that is typed in.
 */
export function useOpenSearch() {
  const router = useRouter();
  const box = useRef<HostInstance>(null);
  const open = async () => {
    useSearchBox.setState({ from: await whereIs(box.current) });
    router.push('/recherche');
  };
  return { box, open };
}
