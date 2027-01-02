// The native piece of what he picks for her (ios/PhoneMediaModule.swift): a photo, the camera, a file, or what he sent here out of another app, for src/phone/pick.ts; and the older picker of screenshots alone, for src/jobs/media.ts.
import { requireOptionalNativeModule } from 'expo';

export type NativePickResult =
  | { canceled: true }
  | { canceled: false; base64: string; bytes: number; name?: string }
  | { canceled: false; error: string };

export type NativeMedia = {
  pickScreenshot(screenshotsOnly: boolean): Promise<NativePickResult>;
};

// id: made there, and never the same twice; small: a small JPEG of a picture; why: it is too big, it cannot be opened, or the camera is off for the app
export type Picked =
  | { canceled: true }
  | { canceled: false; why: 'big' | 'unread' | 'camera' }
  | { canceled: false; id: string; kind: 'picture' | 'file'; base64: string; mime: string; name: string; small?: string };

export type NativeGives = {
  pick(from: 'photo' | 'camera' | 'file', mostBytes: number): Promise<Picked>;
  take(address: string, mostBytes: number): Promise<Picked>;             // what he sent here out of another app
};

export default requireOptionalNativeModule<NativeMedia & NativeGives>('PhoneMedia');
