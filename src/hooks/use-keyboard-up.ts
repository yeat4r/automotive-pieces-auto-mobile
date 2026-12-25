import { useEffect, useState } from 'react';
import { Keyboard, Platform } from 'react-native';

/** True while the keyboard is up — from the moment it starts to come, on iPhone. Never on the web. */
export function useKeyboardUp(): boolean {
  const [up, setUp] = useState(false);
  useEffect(() => {
    const ios = Platform.OS === 'ios';
    const come = Keyboard.addListener(ios ? 'keyboardWillShow' : 'keyboardDidShow', () => setUp(true));
    const go = Keyboard.addListener(ios ? 'keyboardWillHide' : 'keyboardDidHide', () => setUp(false));
    return () => {
      come.remove();
      go.remove();
    };
  }, []);
  return up;
}
