import { Link, useRouter, type Href } from 'expo-router';
import { cloneElement, type ReactElement } from 'react';
import { Platform, View, type StyleProp, type ViewStyle } from 'react-native';

/**
 * From iOS 18 the system itself takes a tile to its page: the picture that
 * was tapped grows into the screen, can be caught half way, and goes back
 * into its tile when the page is pulled down — as in Photos and the App
 * Store. Everywhere else the page comes in from the side.
 */
export const ZOOMS = Platform.OS === 'ios' && Number.parseInt(String(Platform.Version), 10) >= 18;

/** Makes one pressable card the way into `href`. */
export function ZoomLink({ href, children }: { href: Href; children: ReactElement<{ onPress?: () => void; role?: string }> }) {
  const router = useRouter();
  if (!ZOOMS) return cloneElement(children, { onPress: () => router.push(href) });
  return (
    <Link href={href} push asChild>
      {cloneElement(children, { role: 'button' })}
    </Link>
  );
}

/** The picture the page grows out of: one to a card, inside its `ZoomLink`. */
export function ZoomFrom({ style, children }: { style?: StyleProp<ViewStyle>; children: ReactElement }) {
  const picture = (
    <View collapsable={false} style={style}>
      {children}
    </View>
  );
  return ZOOMS ? <Link.AppleZoom>{picture}</Link.AppleZoom> : picture;
}

/** Where that picture is on the page. */
export function ZoomTo({ style, children }: { style?: StyleProp<ViewStyle>; children: ReactElement | null }) {
  const picture = (
    <View collapsable={false} style={style}>
      {children}
    </View>
  );
  return ZOOMS ? <Link.AppleZoomTarget>{picture}</Link.AppleZoomTarget> : picture;
}
