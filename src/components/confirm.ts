import { Alert, Platform } from 'react-native';

/** Asks before a destructive or irreversible action. Alert has no web implementation, so web uses the browser dialog. */
export function confirm(message: string, confirmLabel: string, cancelLabel: string, onConfirm: () => void) {
  if (Platform.OS === 'web') {
    if (window.confirm(message)) onConfirm();
    return;
  }
  Alert.alert('', message, [
    { text: cancelLabel, style: 'cancel' },
    { text: confirmLabel, style: 'destructive', onPress: onConfirm },
  ]);
}
