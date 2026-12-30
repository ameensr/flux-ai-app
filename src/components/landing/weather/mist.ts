// src/components/landing/weather/mist.ts
// Mist weather module: lighter drifting mist layers pushed by gusts + hazy lamp beams.

import {
  drawMistState,
  initMistState,
  updateMistState,
  type MistFlavorConfig,
  type MistState,
} from './mistBase'
import type { WeatherEffectModule } from './types'

const MIST_CONFIG: MistFlavorConfig = {
  mode: 'mist',
  seedOffset: 505,
  baseCount: 28,
  speedRange: [0.22, 0.55],
  radiusRange: [90, 185],
  opacityRange: [0.035, 0.08],
  windSensitivity: 0.72,
}

export const mistModule: WeatherEffectModule<MistState> = {
  id: 'mist',
  init: (ctx) => initMistState(MIST_CONFIG, ctx),
  update: (state, ctx) => updateMistState(state, ctx),
  draw: (canvasCtx, state, ctx) => drawMistState(canvasCtx, state, ctx),
}
