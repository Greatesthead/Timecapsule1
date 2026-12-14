import { Alert, Platform, AlertButton } from 'react-native';

// Alert.alert does nothing on the web, so use the browser's own dialogs there.
export function showAlert(title: string, message?: string, buttons?: AlertButton[]) {
  if (Platform.OS !== 'web') {
    Alert.alert(title, message, buttons);
    return;
  }
  const g: any = globalThis;
  const text = message ? `${title}\n\n${message}` : title;
  if (buttons && buttons.length > 1) {
    const action = buttons.find((b) => b.style !== 'cancel');
    if (g.confirm(text)) action?.onPress?.();
    return;
  }
  g.alert(text);
  buttons?.[0]?.onPress?.();
}
