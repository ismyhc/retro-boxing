export type PlayerIndex = 0 | 1

export type GameStatus = 'countdown' | 'fighting' | 'ko' | 'decision' | 'tie'

export type AnimationState = 'idle' | 'walking' | 'punching' | 'stunned'

export type PunchHand = 'left' | 'right'

export type Facing = 'left' | 'right'

export interface BoxerState {
  x: number // sub-pixels (×100)
  y: number
  vx: number
  vy: number
  score: number
  facing: Facing
  punchCooldown: number
  punchFrame: number // 0 = not punching
  punchHand: PunchHand
  stunFrames: number
  knockbackVx: number
  knockbackVy: number
  animState: AnimationState
  punchHasHit: boolean // prevent multi-hit per punch
}

export interface GameState {
  frame: number
  timer: number // remaining frames
  boxers: [BoxerState, BoxerState]
  status: GameStatus
  winner: PlayerIndex | null
  countdownTimer: number
}

export interface PlayerInput {
  up: boolean
  down: boolean
  left: boolean
  right: boolean
  punch: boolean
}

export interface Rect {
  x: number
  y: number
  width: number
  height: number
}

export type SceneName = 'title' | 'lobby' | 'fight' | 'result'
