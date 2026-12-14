import { Platform, Share } from 'react-native';
import { File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import { showAlert } from './alert';

export async function shareText(text: string, title?: string) {
  if (Platform.OS === 'web') {
    const g: any = globalThis;
    if (g.navigator?.share) {
      try { await g.navigator.share({ title, text }); } catch {}
      return;
    }
    try {
      await g.navigator.clipboard.writeText(text);
      showAlert('Copied', 'The text was copied. Paste it wherever you like.');
    } catch {
      showAlert('Sharing is not available in this browser');
    }
    return;
  }
  await Share.share({ message: text, title });
}

// Photos, videos and voice notes: download the file, then open the phone's share sheet.
export async function shareFile(url: string, ext: string, mimeType: string) {
  if (Platform.OS === 'web') {
    (globalThis as any).open(url, '_blank');
    return;
  }
  try {
    const file = await File.downloadFileAsync(url, new File(Paths.cache, `baada-${Date.now()}.${ext}`));
    if (await Sharing.isAvailableAsync()) await Sharing.shareAsync(file.uri, { mimeType });
    else showAlert('Sharing is not available on this device');
  } catch (e: any) {
    showAlert('Could not share', e?.message ?? String(e));
  }
}

export function notebookToText(raw: string | null): string {
  try {
    const nb = JSON.parse(raw ?? '');
    const parts: string[] = [nb.title || 'Notebook'];
    nb.pages.forEach((p: any, i: number) => {
      parts.push(`\nPage ${i + 1}`);
      if (p.pins?.length) parts.push(p.pins.map((x: any) => `${x.icon} ${x.label}`).join('  '));
      parts.push(p.text);
    });
    return parts.join('\n');
  } catch {
    return raw ?? '';
  }
}

export function emailToText(raw: string | null): string {
  try {
    const em = JSON.parse(raw ?? '');
    return [em.to ? `To: ${em.to}` : '', em.subject ? `Subject: ${em.subject}` : '', '', em.body].join('\n').trim();
  } catch {
    return raw ?? '';
  }
}
