import { TabStack } from '@/components/tab-header';

/** The garage's own stack — see components/tab-header. */
export const unstable_settings = { anchor: 'garage/index' };

export default function Layout() {
  return <TabStack root="garage/index" />;
}
