// The native piece of an app that renews its own screens (ios/PhoneRenewModule.swift), for src/renew/renew.ts.
import { requireOptionalNativeModule } from 'expo';
import type { Native } from '../../src/renew/renew.ts';

export default requireOptionalNativeModule<Native>('PhoneRenew');
