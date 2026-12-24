import { StyleSheet, View } from 'react-native';

import type { ReturnStatus } from '@/api/staff';
import { familyFor, Radius, type ThemeColor } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { useI18n } from '@/i18n/provider';
import { Text } from '@/components/ui/text';

/** A return request's state — the word carries it, the colour repeats it. New requests are red: they wait on the shop. */
const TONE: Record<ReturnStatus, { bg: ThemeColor; fg: ThemeColor }> = {
  REQUESTED: { bg: 'dangerSurface', fg: 'danger' },
  APPROVED: { bg: 'cautionSurface', fg: 'cautionText' },
  RECEIVED: { bg: 'surface', fg: 'info' },
  RESOLVED: { bg: 'successSurface', fg: 'success' },
  REFUSED: { bg: 'surface', fg: 'textMuted' },
  CANCELLED: { bg: 'surface', fg: 'textMuted' },
};

export function ReturnPill({ status }: { status: ReturnStatus }) {
  const { C } = useTheme();
  const { t, rtl } = useI18n();
  const tone = TONE[status];
  return (
    <View style={[styles.pill, { backgroundColor: C[tone.bg] }]}>
      <Text style={{ fontFamily: familyFor('bodySemi', rtl), fontSize: 12, lineHeight: 16, color: C[tone.fg] }}>{t(`returns.status.${status}`)}</Text>
    </View>
  );
}

const styles = StyleSheet.create({ pill: { alignSelf: 'flex-start', borderRadius: Radius.pill, paddingHorizontal: 10, paddingVertical: 3 } });
