// Screenshot picker adapter (slice 3, goal 4): wraps native PhoneMedia (Apple PHPickerViewController)
// with an optional file-picker fallback. Pure TypeScript, zero direct React Native dependency.
import type { NativeMedia } from '../../modules/media/index.ts';

export type PickedPicture =
  | { ok: true; base64: string; bytes: number; name: string }
  | { ok: false; canceled: true }
  | { ok: false; canceled: false; detail: string };

export type FallbackPicker = () => Promise<PickedPicture>;

export function makeMediaPicker(native?: NativeMedia | null, fallback?: FallbackPicker) {
  return {
    async pickScreenshot(screenshotsOnly = true): Promise<PickedPicture> {
      if (native) {
        try {
          const r = await native.pickScreenshot(screenshotsOnly);
          if (r.canceled) return { ok: false, canceled: true };
          if ('error' in r) return { ok: false, canceled: false, detail: r.error || 'Could not pick screenshot.' };
          if (!r.base64) return { ok: false, canceled: false, detail: 'Selected screenshot was empty.' };
          return { ok: true, base64: r.base64, bytes: r.bytes, name: r.name || 'screenshot' };
        } catch (e) {
          return { ok: false, canceled: false, detail: e instanceof Error ? e.message : String(e) };
        }
      }
      if (fallback) {
        try {
          return await fallback();
        } catch (e) {
          return { ok: false, canceled: false, detail: e instanceof Error ? e.message : String(e) };
        }
      }
      return { ok: false, canceled: false, detail: 'Screenshot picker is not available on this device.' };
    },
  };
}

export type MediaPicker = ReturnType<typeof makeMediaPicker>;
