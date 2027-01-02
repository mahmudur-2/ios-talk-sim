// The native piece of the phone's sound (ios/PhoneSoundModule.swift). The app makes the port with makePhoneSound(PhoneSound)
// from src/sound/phone.ts.
import { requireNativeModule } from 'expo';
import type { HarkNative } from '../../src/sound/hark.ts';
import type { Native } from '../../src/sound/phone.ts';

export default requireNativeModule<Native & HarkNative>('PhoneSound');
