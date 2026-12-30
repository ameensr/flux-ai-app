// src/components/landing/weather/seedAndNoise.ts
// Deterministic fixed-seed PRNG (Mulberry32) and lightweight 2D value noise.

import type { DepthLayer } from './types'

export const WEATHER_BASE_SEED = 0x51554241 // 'QUBA'

/**
 * Mulberry32 deterministic PRNG returning [0, 1).
 */
export function createSeededRng(seed: number): () => number {
  let state = seed >>> 0
  return () => {
    state = (state + 0x6d2b79f5) >>> 0
    let t = Math.imul(state ^ (state >>> 15), 1 | state)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

export function rangeSeeded(rng: () => number, min: number, max: number): number {
  return min + rng() * (max - min)
}

function hash2D(ix: number, iy: number): number {
  let h = (ix * 374761393 + iy * 668265263) ^ 0x5bd1e995
  h = Math.imul(h ^ (h >>> 13), 1274126177)
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296
}

function smoothstep(t: number): number {
  return t * t * (3 - 2 * t)
}

/**
 * Smooth 2D value noise in [0, 1] for organic puddle shapes and slow beam modulation.
 */
export function valueNoise2D(x: number, y: number): number {
  const ix = Math.floor(x)
  const iy = Math.floor(y)
  const fx = smoothstep(x - ix)
  const fy = smoothstep(y - iy)

  const v00 = hash2D(ix, iy)
  const v10 = hash2D(ix + 1, iy)
  const v01 = hash2D(ix, iy + 1)
  const v11 = hash2D(ix + 1, iy + 1)

  const top = v00 + (v10 - v00) * fx
  const bottom = v01 + (v11 - v01) * fx
  return top + (bottom - top) * fy
}

export interface LayerProfile {
  layer: DepthLayer
  sizeScale: number
  speedScale: number
  opacityScale: number
  blurPx: number
  parallaxWeight: number
  countShare: number
}

export const DEPTH_LAYERS: readonly LayerProfile[] = [
  {
    layer: 'far',
    sizeScale: 0.62,
    speedScale: 0.56,
    opacityScale: 0.48,
    blurPx: 1.6,
    parallaxWeight: 0.25,
    countShare: 0.36,
  },
  {
    layer: 'middle',
    sizeScale: 1.0,
    speedScale: 1.0,
    opacityScale: 0.85,
    blurPx: 0.4,
    parallaxWeight: 0.6,
    countShare: 0.4,
  },
  {
    layer: 'near',
    sizeScale: 1.42,
    speedScale: 1.45,
    opacityScale: 1.12,
    blurPx: 0,
    parallaxWeight: 1.0,
    countShare: 0.24,
  },
] as const

/**
 * Computes parallax displacement (in CSS px) for a given depth layer.
 */
export function getLayerParallaxOffset(
  layer: DepthLayer,
  pointerX: number,
  pointerY: number,
  scrollY: number
): { dx: number; dy: number } {
  const weight = layer === 'near' ? 1.0 : layer === 'middle' ? 0.58 : 0.24
  const pointerMaxPx = 18
  const scrollMaxPx = 14
  const scrollShift = Math.sin(scrollY * 0.004) * scrollMaxPx
  return {
    dx: pointerX * pointerMaxPx * weight,
    dy: (pointerY * pointerMaxPx * 0.7 + scrollShift) * weight,
  }
}
