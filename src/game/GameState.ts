import type { GameState } from '../types'
import { createBoxerState } from './Boxer'
import {
  ROUND_DURATION, COUNTDOWN_DURATION,
  RING_LEFT, RING_RIGHT, RING_TOP, RING_BOTTOM,
} from '../constants'

export function createInitialGameState(): GameState {
  const centerY = (RING_TOP + RING_BOTTOM) / 2
  const p1x = RING_LEFT + (RING_RIGHT - RING_LEFT) / 3
  const p2x = RING_RIGHT - (RING_RIGHT - RING_LEFT) / 3

  return {
    frame: 0,
    timer: ROUND_DURATION,
    boxers: [
      createBoxerState(p1x, centerY, 'right'),
      createBoxerState(p2x, centerY, 'left'),
    ],
    status: 'countdown',
    winner: null,
    countdownTimer: COUNTDOWN_DURATION,
  }
}
