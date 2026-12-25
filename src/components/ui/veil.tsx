import { BlurView } from 'expo-blur';
import { Platform, StyleSheet, View } from 'react-native';

import { themed, useTheme } from '@/hooks/use-theme';

/**
 * What a bar over a scrolling page lies on: the page's own colour, seen
 * through, with what passes under it softened, and a hairline where it ends.
 *
 * The iPhone and the web blur for real. Android's live blur has to be told
 * what to look at and costs a frame on a long list, so there it is the page's
 * colour, all but opaque.
 */
export function Veil() {
  const { dark } = useTheme();
  const styles = useStyles();
  if (Platform.OS === 'ios') {
    return (
      <BlurView tint={dark ? 'dark' : 'light'} intensity={60} style={StyleSheet.absoluteFill}>
        <View style={[StyleSheet.absoluteFill, styles.veil]} />
      </BlurView>
    );
  }
  return <View style={[StyleSheet.absoluteFill, styles.veil]} />;
}

const useStyles = themed(({ C }) => ({
  veil: {
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: C.border,
    backgroundColor: Platform.OS === 'android' ? C.veilSolid : C.veil,
    ...(Platform.OS === 'web' ? ({ backdropFilter: 'blur(26px) saturate(170%)', WebkitBackdropFilter: 'blur(26px) saturate(170%)' } as object) : {}),
  },
}));
