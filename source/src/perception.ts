import { Color } from 'three';

export const MODES = ['physical', 'rainforest', 'cyberpunk', 'french'] as const;
export type Mode = (typeof MODES)[number];
export type PersonalMode = Exclude<Mode, 'physical'>;

/** Shares the same four interpolation weights across materials, weather, and audio. */
export class PerceptionMix {
  revision = 0;
  readonly weights: Record<Mode, number> = { physical: 1, rainforest: 0, cyberpunk: 0, french: 0 };

  update(selected: Mode, strength: number, step: number) {
    const target = selected === 'physical' ? 0 : strength;
    let changed = false;
    for (const mode of MODES) {
      const weight = mode === 'physical' ? 1 - target : mode === selected ? target : 0;
      const next = this.weights[mode] + (weight - this.weights[mode]) * step;
      // Settle on exact endpoints so callers can skip inactive layers and unchanged material updates.
      const snapped = Math.abs(weight - next) < .0008 ? weight : next;
      changed ||= this.weights[mode] !== snapped;
      this.weights[mode] = snapped;
    }
    if (changed) this.revision++;
  }

  value(physical: number, rainforest: number, cyberpunk: number, french: number) {
    const w = this.weights;
    return physical * w.physical + rainforest * w.rainforest + cyberpunk * w.cyberpunk + french * w.french;
  }

  profile<T extends Record<Mode, unknown>>(profiles: T, value: (profile: T[Mode]) => number) {
    return this.value(value(profiles.physical), value(profiles.rainforest), value(profiles.cyberpunk), value(profiles.french));
  }

  color<T extends Record<Mode, unknown>>(out: Color, profiles: T, color: (profile: T[Mode]) => Color) {
    const a = color(profiles.physical);
    const b = color(profiles.rainforest);
    const c = color(profiles.cyberpunk);
    const d = color(profiles.french);
    return out.setRGB(this.value(a.r, b.r, c.r, d.r), this.value(a.g, b.g, c.g, d.g), this.value(a.b, b.b, c.b, d.b));
  }
}
