import { Children, Fragment, type ReactNode } from 'react';
import { View, type StyleProp, type ViewStyle } from 'react-native';

import { Border, IconSize, Radius, Spacing } from '@/constants/theme';
import { themed } from '@/hooks/use-theme';
import { useI18n } from '@/i18n/provider';

/**
 * Rows that belong together, on one card, with a hairline between them that
 * starts where their words do: past an icon, unless `inset` says otherwise.
 *
 * `head` is what the card opens on — a map, a picture. It goes from edge to
 * edge, and so does the line under it.
 */
export function Group({
  children,
  head,
  inset = Spacing.three + IconSize.large + Spacing.three,
  style,
}: {
  children: ReactNode;
  head?: ReactNode;
  inset?: number;
  style?: StyleProp<ViewStyle>;
}) {
  const styles = useStyles();
  const { rtl } = useI18n();
  return (
    <View style={[styles.card, style]}>
      {head}
      {Children.toArray(children).map((row, i) => (
        <Fragment key={i}>
          {i ? <View style={[styles.rule, rtl ? { marginRight: inset } : { marginLeft: inset }]} /> : head ? <View style={styles.rule} /> : null}
          {row}
        </Fragment>
      ))}
    </View>
  );
}

const useStyles = themed(({ C, Elevation }) => ({
  // The shadow that survives a card which clips what it holds (constants/theme).
  card: { borderRadius: Radius.card, backgroundColor: C.card, overflow: 'hidden', ...Elevation.clipped },
  rule: { height: Border.hairline, backgroundColor: C.border },
}));
