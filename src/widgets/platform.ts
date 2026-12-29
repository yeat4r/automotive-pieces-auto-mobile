import type { BoardFace, Entry, CarFace, OrderFace, QuickFace } from '@/lib/widget-faces';

export type WidgetName = 'OrderWidget' | 'CarWidget' | 'QuickWidget' | 'BoardWidget';

/** What the widgets show now and over the days ahead, one list each. */
export type Faces = { order: Entry<OrderFace>[]; car: Entry<CarFace>[]; quick: QuickFace; board: Entry<BoardFace>[] };

/** What a phone can do about widgets; each platform's file answers for its own. */
export type WidgetPlatform = {
  /** This build can put widgets on the home screen. */
  available: boolean;
  /** The launcher can be asked to add one (Android). */
  canPin: boolean;
  show: (faces: Faces) => Promise<void>;
  pin: (name: WidgetName) => Promise<boolean>;
};
