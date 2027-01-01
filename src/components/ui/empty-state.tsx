import { View, type StyleProp, type ViewStyle } from 'react-native';
import type { SharedValue } from 'react-native-reanimated';

import { Arrive } from '@/components/arrive';
import { Spacing } from '@/constants/theme';
import { themed } from '@/hooks/use-theme';
import { Text } from './text';

/**
 * An empty screen that still looks like the shop: the drawing on a soft
 * halo, a title that says what is missing, a line that says why it will not
 * stay that way, and the ways on. A `scene` — a whole drawing with its own
 * ground and sparkles, like the artist's box — stands on the page instead.
 *
 * `by` is the clock of what has just happened (components/arrive), when this
 * is the answer to it: the drawing comes first, then what it says, then the
 * way on. Without it the page was like this already, and is simply there.
 */
export function EmptyState({
  art,
  title,
  body,
  scene = false,
  compact = false,
  by,
  children,
}: {
  art: React.ReactNode;
  /** The art is a full scene: no halo behind it. */
  scene?: boolean;
  /** Smaller, on a page that has more to say under it. */
  compact?: boolean;
  by?: SharedValue<number>;
  title: string;
  body?: string | null;
  /** The actions — buttons, full width. */
  children?: React.ReactNode;
}) {
  const styles = useStyles();
  return (
    <View style={[styles.root, compact && styles.rootCompact]}>
      <Piece by={by} order={0.8} rise={28} style={scene ? styles.scene : [styles.halo, compact && styles.haloCompact]}>
        {scene ? art : <View style={[styles.disc, compact && styles.discCompact]}>{art}</View>}
      </Piece>
      <Piece by={by} order={1.9}>
        <Text variant="sectionTitle" style={styles.centred}>
          {title}
        </Text>
      </Piece>
      {body ? (
        <Piece by={by} order={2.4}>
          <Text variant="hint" style={[styles.centred, styles.body]}>
            {body}
          </Text>
        </Piece>
      ) : null}
      {children ? (
        <Piece by={by} order={3.2} style={styles.actions}>
          {children}
        </Piece>
      ) : null}
    </View>
  );
}

function Piece({ by, order, rise = 14, style, children }: { by?: SharedValue<number>; order: number; rise?: number; style?: StyleProp<ViewStyle>; children: React.ReactNode }) {
  if (!by) return <View style={style}>{children}</View>;
  return (
    <Arrive by={by} order={order} rise={rise} style={style}>
      {children}
    </Arrive>
  );
}

const useStyles = themed(({ C, shadow }) => ({
  root: { alignItems: 'center', gap: Spacing.two, paddingHorizontal: Spacing.four, paddingVertical: Spacing.five },
  halo: {
    width: 184,
    height: 184,
    borderRadius: 92,
    backgroundColor: C.surface,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: Spacing.three,
  },
  disc: {
    width: 148,
    height: 148,
    borderRadius: 74,
    backgroundColor: C.raised,
    alignItems: 'center',
    justifyContent: 'center',
    ...shadow(8, 18, 0.08),
  },
  rootCompact: { paddingVertical: Spacing.three, paddingHorizontal: 0 },
  haloCompact: { width: 132, height: 132, borderRadius: 66, marginBottom: Spacing.two },
  discCompact: { width: 106, height: 106, borderRadius: 53 },
  scene: { alignItems: 'center', marginBottom: Spacing.two },
  centred: { textAlign: 'center' },
  body: { maxWidth: 300 },
  actions: { alignSelf: 'stretch', gap: Spacing.two, marginTop: Spacing.three, maxWidth: 420, width: '100%', marginHorizontal: 'auto' },
}));
