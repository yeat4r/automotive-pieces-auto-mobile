import { useRef } from 'react';
import { ScrollView, type ScrollViewProps, type ScrollViewInstance } from 'react-native';

import { useI18n } from '@/i18n/provider';

/**
 * A horizontal row that scrolls — families, chips, makes.
 *
 * Under Arabic the app lays rows out right-to-left itself (`row-reverse`),
 * so the first item sits at the right-hand end of the content. A plain
 * horizontal ScrollView still opens at the left, which showed an Arabic
 * reader the LAST items first. The rail opens at the end instead, and as its
 * content arrives or changes it stays as far from that end as it was: a row
 * scrolled along is not sent back to its start by one pill more.
 */
export function Rail({ onContentSizeChange, onLayout, onScroll, contentContainerStyle, ...props }: ScrollViewProps) {
  const { rtl } = useI18n();
  const ref = useRef<ScrollViewInstance>(null);
  // How far the first item is out of sight, and how much is seen.
  const along = useRef(0);
  const seen = useRef(0);
  return (
    <ScrollView
      ref={ref}
      horizontal
      showsHorizontalScrollIndicator={false}
      scrollEventThrottle={32}
      {...props}
      // A row too short to scroll still starts on the right.
      contentContainerStyle={rtl ? [{ flexGrow: 1 }, contentContainerStyle] : contentContainerStyle}
      onLayout={(e) => {
        seen.current = e.nativeEvent.layout.width;
        onLayout?.(e);
      }}
      onScroll={(e) => {
        const { contentOffset, contentSize, layoutMeasurement } = e.nativeEvent;
        along.current = Math.max(0, contentSize.width - layoutMeasurement.width - contentOffset.x);
        onScroll?.(e);
      }}
      onContentSizeChange={(w, h) => {
        if (rtl) {
          if (along.current > 1 && seen.current) ref.current?.scrollTo({ x: Math.max(0, w - seen.current - along.current), animated: false });
          else ref.current?.scrollToEnd({ animated: false });
        }
        onContentSizeChange?.(w, h);
      }}
    />
  );
}
