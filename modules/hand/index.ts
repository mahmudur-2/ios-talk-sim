// The native piece of two doors that only he opens (ios/PhoneHandModule.swift): his calendar, and a draft in Messages. For src/phone/hand.ts.
import { requireOptionalNativeModule } from 'expo';
import type { NativeHand } from '../../src/phone/hand.ts';

export default requireOptionalNativeModule<NativeHand>('PhoneHand');
