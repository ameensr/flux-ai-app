// src/components/landing/weather/rain.ts
// Rain weather module: 3 depth layers, gusts, wet surface + puddles, ripples, edge droplets.

import {
  drawRainState,
  initRainState,
  updateRainState,
  type RainFlavorConfig,
  type RainState,
} from './rainBase'
import type { WeatherEffectModule } from './types'

const RAIN_CONFIG: RainFlavorConfig = {
  id: 'rain',
  seedOffset: 101,
  baseCount: 145,
  speedRange: [11, 18.5],
  lengthRange: [15, 28],
  widthRange: [1.1, 1.9],
  opacityRange: [0.3, 0.72],
  windSensitivity: 0.75,
  enableWetSurface: true,
  enableSplashes: true,
  enableEdgeDroplets: true,
}

export const rainModule: WeatherEffectModule<RainState> = {
  id: 'rain',
  init: (ctx) => initRainState(RAIN_CONFIG, ctx),
  update: (state, ctx) => updateRainState(state, ctx),
  draw: (canvasCtx, state, ctx) => drawRainState(canvasCtx, state, ctx),
}
