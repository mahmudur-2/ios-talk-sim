// The native piece of APNs push notifications (ios/PhonePushModule.swift). The app makes the port with
// makePhonePush(PhonePush) from src/push/phone.ts. Loaded optionally so JS startup never crashes if unlinked.
import { requireOptionalNativeModule } from 'expo';
import type { NativeLater } from '../../src/push/later.ts';
import type { Native, NativeRight } from '../../src/push/phone.ts';

export default requireOptionalNativeModule<Native & NativeRight & NativeLater>('PhonePush');
