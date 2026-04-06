import type { GameState } from '../types'
import { KO_SCORE } from '../constants'

export function updateTimer(state: GameState) {
  if (state.status !== 'fighting') return

  state.timer--

  // Check KO
  for (let i = 0; i < 2; i++) {
    if (state.boxers[i].score >= KO_SCORE) {
      state.status = 'ko'
      state.winner = i as 0 | 1
      return
    }
  }

  // Check time
  if (state.timer <= 0) {
    state.timer = 0
    const s0 = state.boxers[0].score
    const s1 = state.boxers[1].score
    if (s0 > s1) {
      state.status = 'decision'
      state.winner = 0
    } else if (s1 > s0) {
      state.status = 'decision'
      state.winner = 1
    } else {
      state.status = 'tie'
      state.winner = null
    }
  }
}
