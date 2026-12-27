// Native look module (ios/PhoneLookModule.swift): synchronous UserDefaults theme store, the app's own name, a tick, a copy + native iOS glass blur view.
import { requireNativeView, requireOptionalNativeModule } from 'expo';
import type { ComponentType } from 'react';
import type { ViewProps } from 'react-native';

export type NativeLook = {
  getTheme(): string | null;
  setTheme(id: string, lightHex: string, darkHex: string, home?: 'light' | 'dark'): void;
  getName(): string | null;
  tick(kind: 'tap' | 'soft' | 'yes'): void;
  copy(text: string): void;
};

export type PhoneGlassNativeProps = ViewProps & {
  blur: number;
  mode: 'light' | 'dark';
};

export const PhoneLook = requireOptionalNativeModule<NativeLook>('PhoneLook');

let cachedGlass: ComponentType<PhoneGlassNativeProps> | null = null;
try {
  cachedGlass = requireNativeView<PhoneGlassNativeProps>('PhoneLook');
} catch {
  cachedGlass = null;
}

export const PhoneGlassNativeView = cachedGlass;
