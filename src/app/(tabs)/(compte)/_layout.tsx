import { TabStack } from '@/components/tab-header';

/** The account's own stack — see components/tab-header. */
export const unstable_settings = { anchor: 'compte/index' };

export default function Layout() {
  return <TabStack root="compte/index" />;
}
