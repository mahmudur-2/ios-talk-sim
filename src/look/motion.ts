// Theme motion, glass, and voice-light helpers (slice 2, goal 3).
// - Uses ONLY the tokens already defined in src/look/themes.ts (zero invented colours).
// - Every motion helper honours the phone's reduce-motion setting.
// - Pure TypeScript, no React Native dependency, unit-testable in Node.
import type { HerState } from '../talk/lines.ts';
import type { Colors, Motion, Theme } from './themes.ts';

export type ResolvedMotion =
  | { kind: 'instant'; duration: 0 }
  | { kind: 'timing'; duration: number; bezier: [number, number, number, number] }
  | { kind: 'spring'; mass: number; stiffness: number; damping: number };

export function motionConfig(m: Motion, reduceMotion: boolean): ResolvedMotion {
  if (reduceMotion) return { kind: 'instant', duration: 0 };
  if (m.type === 'timing') return { kind: 'timing', duration: m.duration, bezier: m.bezier };
  return { kind: 'spring', mass: m.mass, stiffness: m.stiffness, damping: m.damping };
}

export type PressEffect = { scale: number; opacity: number };

export function pressTransform(press: Theme['motion']['press'], pressed: boolean, reduceMotion: boolean): PressEffect {
  if (!pressed) return { scale: 1, opacity: 1 };
  if (reduceMotion) {
    // Respect reduce-motion: never scale/shift elements; use a calm opacity feedback instead.
    return { scale: 1, opacity: press.kind === 'opacity' ? press.value : 0.85 };
  }
  return press.kind === 'scale' ? { scale: press.value, opacity: 1 } : { scale: 1, opacity: press.value };
}

export type GlassRole = keyof Theme['blur'];
export type GlassSpec = { blur: number; backgroundColor: string; borderColor: string };

export function glassSpec(role: GlassRole, theme: Theme, colors: Colors): GlassSpec {
  const blur = theme.blur[role];
  const backgroundColor =
    role === 'bar'
      ? colors.bar
      : role === 'sheet'
        ? (blur > 0 ? colors.raised : colors.page)
        : role === 'notif'
          ? colors.notif
          : colors.surface;
  return { blur, backgroundColor, borderColor: colors.line };
}

export type VoiceLightSpec = {
  coreColor: string;
  ringColor: string;
  trackColor: string;
  labelColor: string;
  targetScale: number;
  pulseScale: number;
  ringOpacity: number;
  animate: boolean;
};

// Voice light visual tokens derived strictly from the active theme's Colors contract.
export function voiceLightSpec(state: HerState, colors: Colors, reduceMotion: boolean): VoiceLightSpec {
  if (state === 'listening') {
    return {
      coreColor: colors.light,
      ringColor: colors.lightRing,
      trackColor: colors.lightTrack,
      labelColor: colors.accentInk,
      targetScale: reduceMotion ? 1 : 1.08,
      pulseScale: reduceMotion ? 1 : 1.24,
      ringOpacity: 1,
      animate: !reduceMotion,
    };
  }
  if (state === 'thinking') {
    return {
      coreColor: colors.signal,
      ringColor: colors.signalTrack,
      trackColor: colors.signalSoft,
      labelColor: colors.signalInk,
      targetScale: 1,
      pulseScale: reduceMotion ? 1 : 1.14,
      ringOpacity: 0.9,
      animate: !reduceMotion,
    };
  }
  if (state === 'speaking') {
    return {
      coreColor: colors.ok,
      ringColor: colors.lightRing,
      trackColor: colors.tint,
      labelColor: colors.okInk,
      targetScale: reduceMotion ? 1 : 1.04,
      pulseScale: reduceMotion ? 1 : 1.18,
      ringOpacity: 0.95,
      animate: !reduceMotion,
    };
  }
  return {
    coreColor: colors.sub,
    ringColor: colors.line,
    trackColor: colors.soft,
    labelColor: colors.sub,
    targetScale: 1,
    pulseScale: 1,
    ringOpacity: 0.55,
    animate: false,
  };
}
