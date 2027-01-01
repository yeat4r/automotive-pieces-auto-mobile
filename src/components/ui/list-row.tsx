import { Feather } from '@expo/vector-icons';
import type { Href } from 'expo-router';
import { View } from 'react-native';

import { Border, Radius, Spacing } from '@/constants/theme';
import { themed, useTheme } from '@/hooks/use-theme';
import { useI18n } from '@/i18n/provider';
import { PressScale } from './press-scale';
import { Text } from './text';
import { ZoomFrom, ZoomLink } from './zoom';

/** The mark's side, and where the words start after it. */
export const ROW_MARK = 40;
const PAD = Spacing.three;

/**
 * One choice of a list: what it is, what the shop knows about it on the line
 * under it, and the way in.
 *
 * The rows of a list share one card, as those of a search do: `first` and
 * `last` round its ends. Forty makes as forty cards was forty edges to read
 * past.
 *
 * `detail` is `string | null`, and a null renders nothing: a row about a
 * model with no recorded years shows the model and stops. No placeholder, no
 * "—", no "année inconnue".
 *
 * With `href` it is a link, and on an iPhone its mark grows into the page
 * (ui/zoom). The whole row is the touch target, 60pt tall against the 44
 * minimum — this is scrolled with a thumb by somebody holding a gearbox part
 * in the other hand.
 */
export function ListRow({
  title,
  detail = null,
  leading = null,
  first = false,
  last = false,
  href,
  onPress,
}: {
  title: string;
  detail?: string | null;
  /** A mark before the title — a make's logo in the picker. */
  leading?: React.ReactElement | null;
  first?: boolean;
  last?: boolean;
  href?: Href;
  onPress?: () => void;
}) {
  const { C } = useTheme();
  const styles = useStyles();
  const { rtl } = useI18n();
  const inset = PAD + (leading ? ROW_MARK + Spacing.three : 0);
  const align = { textAlign: rtl ? ('right' as const) : ('left' as const) };
  const row = (
    <PressScale
      accessibilityRole="button"
      accessibilityLabel={[title, detail].filter(Boolean).join(', ')}
      onPress={onPress}
      style={[styles.row, { flexDirection: rtl ? 'row-reverse' : 'row' }, first && styles.first, last && styles.last]}
      pressedStyle={styles.pressed}
      scaleTo={0.985}
    >
      {leading ? href ? <ZoomFrom style={styles.mark}>{leading}</ZoomFrom> : leading : null}
      <View style={styles.text}>
        <Text variant="rowTitle" style={align}>
          {title}
        </Text>
        {detail ? (
          <Text variant="hint" style={align}>
            {detail}
          </Text>
        ) : null}
      </View>
      <Feather name={rtl ? 'chevron-left' : 'chevron-right'} size={20} color={C.textFaint} />
    </PressScale>
  );
  return (
    <View style={[styles.wrap, first && styles.first, last && styles.last]}>
      {first ? null : <View style={[styles.rule, rtl ? { marginRight: inset } : { marginLeft: inset }]} />}
      {href ? <ZoomLink href={href}>{row}</ZoomLink> : row}
    </View>
  );
}

const useStyles = themed(({ C }) => ({
  wrap: { backgroundColor: C.card },
  first: { borderTopLeftRadius: Radius.card, borderTopRightRadius: Radius.card },
  last: { borderBottomLeftRadius: Radius.card, borderBottomRightRadius: Radius.card },
  rule: { height: Border.hairline, backgroundColor: C.border },
  row: { minHeight: 60, alignItems: 'center', gap: Spacing.three, paddingHorizontal: PAD, paddingVertical: Spacing.two },
  mark: { width: ROW_MARK, height: ROW_MARK, borderRadius: ROW_MARK / 2 },
  text: { flex: 1, minWidth: 0, gap: 1 },
  pressed: { backgroundColor: C.surface },
}));
