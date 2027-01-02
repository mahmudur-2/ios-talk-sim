// The native piece of what her hands made (ios/PhonePageModule.swift): a page of hers in a view that loads nothing and leads nowhere, a file of hers in the viewer of iOS, a page of
// the web in Apple's own sheet, and the glance that says it was he.
import { requireNativeView, requireOptionalNativeModule } from 'expo';
import type { ComponentType } from 'react';
import type { ViewProps } from 'react-native';

export type NativePage = { open(name: string, base64: string): Promise<boolean>; web(address: string): void; glance(why: string): Promise<boolean> };
// insets: how much of its top and its foot lies under the phone's own bars
export type PageProps = ViewProps & { html: string; insets?: [top: number, bottom: number]; onThere?: () => void };

export const PhonePage = requireOptionalNativeModule<NativePage>('PhonePage');

let view: ComponentType<PageProps> | null = null;
try { view = PhonePage && requireNativeView<PageProps>('PhonePage'); } catch { view = null; }
export const PhonePageView = view;
