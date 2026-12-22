import { requireNativeView, requireOptionalNativeModule } from 'expo';
import type { ComponentType } from 'react';
import { Platform, processColor, type ViewProps } from 'react-native';

/**
 * Liquid glass on Android: the glass of Kyant0/AndroidLiquidGlass, drawn by
 * the phone's graphics chip (modules/liquid-glass). It bends what is behind
 * it, which a blur does not.
 *
 * Android 13 and later, in an app built with the module. Expo Go and an app
 * built before it have none: `LIQUID` is false there and the callers keep
 * what they had.
 */
export const LIQUID =
  Platform.OS === 'android' &&
  typeof Platform.Version === 'number' &&
  Platform.Version >= 33 &&
  requireOptionalNativeModule('LiquidGlass') != null;

type BackdropProps = ViewProps & {
  /** What a glass calls it by. One of a name on screen at a time. */
  backdropName: string;
};

type GlassProps = ViewProps & {
  /** The backdrops seen through it, the furthest first. It must not sit inside one of them. */
  behind: string[];
  radius: number;
  blur?: number;
  /** 1 leaves colours as they are. */
  saturation?: number;
  /** How far in from the edge the glass bends, and by how much. */
  refractionHeight: number;
  refractionAmount: number;
  /** Colours part a little at the corners, as in a prism. */
  dispersion?: boolean;
  /** The depth of the shade the edge throws inside. */
  innerShadow?: number;
  tint?: string;
  /** Shown where the backdrops are empty. */
  base?: string;
  /** Flat at its own size, glass as it is scaled up: fully at 1 + swell. */
  swell?: number;
};

type Native<P> = ComponentType<P>;
type NativeGlassProps = Omit<GlassProps, 'tint' | 'base'> & { tint: number; base: number };

const NativeBackdrop: Native<BackdropProps> | null = LIQUID ? requireNativeView<BackdropProps>('LiquidGlass', 'LiquidBackdropView') : null;
const NativeGlass: Native<NativeGlassProps> | null = LIQUID ? requireNativeView<NativeGlassProps>('LiquidGlass', 'LiquidGlassView') : null;

const argb = (color: string) => (processColor(color) as number | null) ?? 0;

/** Content a glass can be laid over. Only where `LIQUID`. */
export function LiquidBackdrop(props: BackdropProps) {
  return NativeBackdrop ? <NativeBackdrop {...props} /> : null;
}

/**
 * The glass itself. Only where `LIQUID`. Put it inside a view that lets
 * touches through (`pointerEvents="none"`): a native view of its own does not
 * listen to that prop.
 */
export function LiquidGlass({ tint = 'transparent', base = 'white', ...props }: GlassProps) {
  return NativeGlass ? <NativeGlass {...props} tint={argb(tint)} base={argb(base)} /> : null;
}
