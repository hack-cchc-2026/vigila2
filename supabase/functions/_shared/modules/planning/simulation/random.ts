// Generador pseudoaleatorio reproducible (mulberry32): misma semilla, mismos datos.
import type { Rango } from "./parameters.ts";

export class Azar {
  private s: number;
  constructor(semilla: number) {
    this.s = semilla >>> 0;
  }
  /** [0, 1) */
  num(): number {
    this.s = (this.s + 0x6d2b79f5) >>> 0;
    let t = this.s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }
  /** Entero en [min, max]. */
  entre(min: number, max: number): number {
    return min + Math.floor(this.num() * (max - min + 1));
  }
  rango([min, max]: Rango): number {
    return this.entre(min, max);
  }
  si(p: number): boolean {
    return this.num() < p;
  }
  elegir<T>(xs: readonly T[]): T {
    return xs[Math.floor(this.num() * xs.length)];
  }
  /** Elige una clave según sus pesos. */
  pesos<K extends string>(p: Record<K, number>): K {
    const claves = Object.keys(p) as K[];
    const total = claves.reduce((s, k) => s + p[k], 0);
    let x = this.num() * total;
    for (const k of claves) {
      x -= p[k];
      if (x < 0) return k;
    }
    return claves[claves.length - 1];
  }
  /** Variación de ±pct alrededor de base, redondeada. */
  variar(base: number, pct: number): number {
    return Math.max(1, Math.round(base * (1 + (this.num() * 2 - 1) * pct)));
  }
}
