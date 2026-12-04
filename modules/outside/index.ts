// The native piece of a press from outside (ios/PhoneOutsideModule.swift). The app makes the port with
// makePhoneOutside(PhoneOutside) from src/outside/phone.ts.
import { requireNativeModule } from 'expo';
import type { Native } from '../../src/outside/phone.ts';

export default requireNativeModule<Native>('PhoneOutside');
