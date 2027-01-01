import { useEffect, useState } from 'react';
import { Keyboard, Platform } from 'react-native';

/** How much of the screen the keyboard takes — from the moment it starts to come, on iPhone. Never anything on the web. */
export function useKeyboardHeight(): number {
  const [height, setHeight] = useState(0);
  useEffect(() => {
    const ios = Platform.OS === 'ios';
    const come = Keyboard.addListener(ios ? 'keyboardWillShow' : 'keyboardDidShow', (e) => setHeight(Math.max(1, Math.round(e.endCoordinates?.height ?? 1))));
    const go = Keyboard.addListener(ios ? 'keyboardWillHide' : 'keyboardDidHide', () => setHeight(0));
    return () => {
      come.remove();
      go.remove();
    };
  }, []);
  return height;
}

/** True while the keyboard is up. */
export function useKeyboardUp(): boolean {
  return useKeyboardHeight() > 0;
}
