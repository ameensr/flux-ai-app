// src/components/landing/weather/fog.ts
// Fog weather module: thicker 3-layer drifting fog bank + slow hazy lamp beams.

import {
  drawMistState,
  initMistState,
  updateMistState,
  type MistFlavorConfig,
  type MistState,
} from './mistBase'
import type { WeatherEffectModule } from './types'

const FOG_CONFIG: MistFlavorConfig = {
  mode: 'fog',
  seedOffset: 606,
  baseCount: 34,
  speedRange: [0.14, 0.36],
  radiusRange: [110, 225],
  opacityRange: [0.05, 0.11],
  windSensitivity: 0.38,
}

export const fogModule: WeatherEffectModule<MistState> = {
  id: 'fog',
  init: (ctx) => initMistState(FOG_CONFIG, ctx),
  update: (state, ctx) => updateMistState(state, ctx),
  draw: (canvasCtx, state, ctx) => drawMistState(canvasCtx, state, ctx),
}
