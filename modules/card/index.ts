// The native piece of her card on the lock screen (ios/PhoneCardModule.swift), for src/outside/card.ts. Null in an install of before it.
import { requireOptionalNativeModule } from 'expo';
import type { NativeCard } from '../../src/outside/card.ts';

export default requireOptionalNativeModule<NativeCard>('PhoneCard');
