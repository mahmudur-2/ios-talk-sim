// Native iOS screenshot picker (ios/PhoneMediaModule.swift).
import { requireOptionalNativeModule } from 'expo';

export type NativePickResult =
  | { canceled: true }
  | { canceled: false; base64: string; bytes: number; name?: string }
  | { canceled: false; error: string };

export type NativeMedia = {
  pickScreenshot(screenshotsOnly: boolean): Promise<NativePickResult>;
};

export default requireOptionalNativeModule<NativeMedia>('PhoneMedia');
