import { Feather } from '@expo/vector-icons';
import type { ReactNode } from 'react';
import { Pressable, View } from 'react-native';

import { familyFor, IconSize, Spacing, Tap } from '@/constants/theme';
import { themed, useTheme } from '@/hooks/use-theme';
import { useI18n } from '@/i18n/provider';
import { Text } from './text';

/**
 * A line of an order — where it goes, who takes it, how it is paid — in the
 * checkout and on the order itself (ui/group holds them): an icon or a
 * drawing in its place, what is set or what to add, and a chevron when it
 * opens something.
 */
export function DetailRow({ icon, lead, title, sub, strong = false, error, onPress, testID }: { icon?: React.ComponentProps<typeof Feather>['name']; lead?: ReactNode; title: string; sub?: string | null; /** Not filled in yet: it asks. */ strong?: boolean; error?: string; onPress?: () => void; testID?: string }) {
  const { C } = useTheme();
  const styles = useStyles();
  const { rtl } = useI18n();
  const start = { textAlign: rtl ? ('right' as const) : ('left' as const) };
  return (
    <Pressable
      accessibilityRole={onPress ? 'button' : undefined}
      disabled={!onPress}
      onPress={onPress}
      testID={testID}
      style={({ pressed }) => [styles.row, { flexDirection: rtl ? 'row-reverse' : 'row' }, pressed && styles.pressed]}
    >
      {lead ? <View style={styles.lead}>{lead}</View> : <Feather name={icon} size={IconSize.large} color={error ? C.danger : C.text} />}
      <View style={styles.words}>
        <Text numberOfLines={2} style={[styles.title, start, { fontFamily: familyFor(strong ? 'bodySemi' : 'body', rtl) }, error ? { color: C.danger } : null]}>
          {title}
        </Text>
        {sub ? (
          <Text variant="hint" numberOfLines={2} style={start}>
            {sub}
          </Text>
        ) : null}
        {error ? (
          <Text variant="hint" tone={C.danger} style={start}>
            {error}
          </Text>
        ) : null}
      </View>
      {onPress ? <Feather name={rtl ? 'chevron-left' : 'chevron-right'} size={IconSize.large} color={C.textMuted} /> : null}
    </Pressable>
  );
}

const useStyles = themed(({ C }) => ({
  row: { alignItems: 'center', gap: Spacing.three, minHeight: Tap.primary + 12, paddingVertical: Spacing.two + 2, paddingHorizontal: Spacing.three },
  pressed: { backgroundColor: C.surfacePressed },
  lead: { minWidth: IconSize.large, alignItems: 'center' },
  words: { flex: 1, minWidth: 0, gap: 1 },
  title: { fontSize: 16, lineHeight: 22, color: C.text },
}));
