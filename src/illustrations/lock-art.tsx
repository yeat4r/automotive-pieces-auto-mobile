import { Drawing } from './drawing';
import verrou from './drawn/telephone-verrou';

/** A phone with a padlock on its screen, in the hand of the shop's artist (assets/illustrations/telephone-verrou.svg, after `conseil-photo.svg`). */
export function LockedPhoneArt({ width = 112 }: { width?: number }) {
  return <Drawing xml={verrou} width={width} height={(width * 142) / 134} />;
}
