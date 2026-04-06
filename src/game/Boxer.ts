import type { BoxerState, PunchHand, Facing, Rect } from '../types'
import {
  BOXER_BODY_WIDTH, BOXER_BODY_HEIGHT,
  GLOVE_SIZE, GLOVE_OFFSET_X, GLOVE_OFFSET_Y,
  PUNCH_EXTEND_DISTANCE, PUNCH_WINDUP_FRAMES, PUNCH_ACTIVE_FRAMES,
} from '../constants'

export function createBoxerState(x: number, y: number, facing: Facing): BoxerState {
  return {
    x,
    y,
    vx: 0,
    vy: 0,
    score: 0,
    facing,
    punchCooldown: 0,
    punchFrame: 0,
    punchHand: 'left',
    stunFrames: 0,
    knockbackVx: 0,
    knockbackVy: 0,
    animState: 'idle',
    punchHasHit: false,
  }
}

export function getBodyRect(b: BoxerState): Rect {
  return {
    x: b.x - BOXER_BODY_WIDTH / 2,
    y: b.y - BOXER_BODY_HEIGHT / 2,
    width: BOXER_BODY_WIDTH,
    height: BOXER_BODY_HEIGHT,
  }
}

function facingSign(f: Facing): number {
  return f === 'right' ? 1 : -1
}

function getPunchExtension(b: BoxerState): number {
  if (b.punchFrame === 0) return 0
  if (b.punchFrame <= PUNCH_WINDUP_FRAMES) return 0
  if (b.punchFrame <= PUNCH_WINDUP_FRAMES + PUNCH_ACTIVE_FRAMES) return PUNCH_EXTEND_DISTANCE
  return PUNCH_EXTEND_DISTANCE / 2 // retracting
}

export function getGloveRect(b: BoxerState, hand: PunchHand): Rect {
  const sign = facingSign(b.facing)
  const lateralSign = hand === 'left' ? -1 : 1
  const extend = (b.punchHand === hand) ? getPunchExtension(b) : 0

  return {
    x: b.x + sign * (GLOVE_OFFSET_X + extend) - GLOVE_SIZE / 2,
    y: b.y + lateralSign * GLOVE_OFFSET_Y - GLOVE_SIZE / 2,
    width: GLOVE_SIZE,
    height: GLOVE_SIZE,
  }
}

export function isPunchActive(b: BoxerState): boolean {
  return b.punchFrame > PUNCH_WINDUP_FRAMES &&
    b.punchFrame <= PUNCH_WINDUP_FRAMES + PUNCH_ACTIVE_FRAMES
}

export function rectsOverlap(a: Rect, b: Rect): boolean {
  return a.x < b.x + b.width &&
    a.x + a.width > b.x &&
    a.y < b.y + b.height &&
    a.y + a.height > b.y
}
