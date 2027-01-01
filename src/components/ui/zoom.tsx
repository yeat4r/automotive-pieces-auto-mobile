import { Link, useRouter, type Href } from 'expo-router';
import { cloneElement, type ReactElement, type Ref } from 'react';
import { Platform, StyleSheet, View, type HostInstance, type StyleProp, type ViewStyle } from 'react-native';

/**
 * From iOS 18 the system itself takes a tile to its page: the picture that
 * was tapped grows into the screen, can be caught half way, and goes back
 * into its tile when the page is pulled down — as in Photos and the App
 * Store. Everywhere else the page comes in from the side.
 */
export const ZOOMS = Platform.OS === 'ios' && Number.parseInt(String(Platform.Version), 10) >= 18;

/**
 * Makes one pressable card the way into `href`.
 *
 * The link hands its props to the card through a Slot, and a Slot throws when
 * its child's style is a list: it is made one here, whatever the card gave.
 *
 * `onOpen` is told as the page opens.
 */
export function ZoomLink({ href, onOpen, children }: { href: Href; onOpen?: () => void; children: ReactElement<{ onPress?: () => void; role?: string; style?: StyleProp<ViewStyle> }> }) {
  const router = useRouter();
  const open = () => {
    onOpen?.();
    router.push(href);
  };
  if (!ZOOMS) return cloneElement(children, { onPress: open });
  return (
    <Link href={href} push asChild onPress={onOpen}>
      {cloneElement(children, { role: 'button', style: StyleSheet.flatten(children.props.style) })}
    </Link>
  );
}

/** The picture the page grows out of: one to a card, inside its `ZoomLink`. `picture` is told where it is, for what else leaves from it. */
export function ZoomFrom({ style, picture, children }: { style?: StyleProp<ViewStyle>; picture?: Ref<HostInstance>; children: ReactElement }) {
  const held = (
    <View ref={picture} collapsable={false} style={StyleSheet.flatten(style)}>
      {children}
    </View>
  );
  return ZOOMS ? <Link.AppleZoom>{held}</Link.AppleZoom> : held;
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
