import { View } from 'react-native';

import { Spacing } from '@/constants/theme';
import { themed } from '@/hooks/use-theme';
import { Text } from './text';

/**
 * An empty screen that still looks like the shop: the drawing on a soft
 * halo, a title that says what is missing, a line that says why it will not
 * stay that way, and the ways on. A `scene` — a whole drawing with its own
 * ground and sparkles, like the artist's box — stands on the page instead.
 */
export function EmptyState({
  art,
  title,
  body,
  scene = false,
  compact = false,
  children,
}: {
  art: React.ReactNode;
  /** The art is a full scene: no halo behind it. */
  scene?: boolean;
  /** Smaller, on a page that has more to say under it. */
  compact?: boolean;
  title: string;
  body?: string | null;
  /** The actions — buttons, full width. */
  children?: React.ReactNode;
}) {
  const styles = useStyles();
  return (
    <View style={[styles.root, compact && styles.rootCompact]}>
      {scene ? (
        <View style={styles.scene}>{art}</View>
      ) : (
        <View style={[styles.halo, compact && styles.haloCompact]}>
          <View style={[styles.disc, compact && styles.discCompact]}>{art}</View>
        </View>
      )}
      <Text variant="sectionTitle" style={styles.centred}>
        {title}
      </Text>
      {body ? (
        <Text variant="hint" style={[styles.centred, styles.body]}>
          {body}
        </Text>
      ) : null}
      {children ? <View style={styles.actions}>{children}</View> : null}
    </View>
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
