import { TabStack } from '@/components/tab-header';

/** The catalogue's own stack — see components/tab-header. */
export const unstable_settings = { anchor: 'catalogue/index' };

export default function Layout() {
  return <TabStack root="catalogue/index" />;
}
