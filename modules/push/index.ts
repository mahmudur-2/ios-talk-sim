// The native piece of APNs push notifications (ios/PhonePushModule.swift). The app makes the port with
// makePhonePush(PhonePush) from src/push/phone.ts.
import { requireNativeModule } from 'expo';
import type { Native } from '../../src/push/phone.ts';

export default requireNativeModule<Native>('PhonePush');
