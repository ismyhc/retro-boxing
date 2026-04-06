import type { BoxerState, PlayerInput, PlayerIndex } from '../types'
import {
  PUNCH_COOLDOWN, PUNCH_TOTAL_FRAMES,
  POWER_PUNCH_RANGE, MIN_PUNCH_RANGE,
  LONG_PUNCH_SCORE, POWER_PUNCH_SCORE,
  KNOCKBACK_FORCE, STUN_FRAMES,
} from '../constants'
import { isPunchActive, getGloveRect, getBodyRect, rectsOverlap } from './Boxer'

export interface PunchEvent {
  attacker: PlayerIndex
  defender: PlayerIndex
  points: number
  type: 'long' | 'power' | 'blocked' | 'whiff'
}

export function updatePunch(
  boxer: BoxerState,
  input: PlayerInput,
  opponent: BoxerState,
  attackerIdx: PlayerIndex,
): PunchEvent | null {
  let event: PunchEvent | null = null

  // Start punch
  if (input.punch && boxer.punchFrame === 0 && boxer.punchCooldown === 0 && boxer.stunFrames === 0) {
    boxer.punchFrame = 1
    boxer.punchHand = boxer.punchHand === 'left' ? 'right' : 'left'
    boxer.punchCooldown = PUNCH_COOLDOWN
    boxer.punchHasHit = false
  }

  // Advance punch
  if (boxer.punchFrame > 0) {
    boxer.punchFrame++

    // Check hit on every active frame (but only score once per punch)
    if (isPunchActive(boxer) && !boxer.punchHasHit) {
      const defenderIdx = (attackerIdx === 0 ? 1 : 0) as PlayerIndex
      event = checkPunchHit(boxer, opponent, attackerIdx, defenderIdx)
      if (event) {
        boxer.punchHasHit = true
      }
    }

    if (boxer.punchFrame > PUNCH_TOTAL_FRAMES) {
      boxer.punchFrame = 0
    }
  }

  return event
}

function checkPunchHit(
  attacker: BoxerState,
  defender: BoxerState,
  attackerIdx: PlayerIndex,
  defenderIdx: PlayerIndex,
): PunchEvent | null {
  const punchGlove = getGloveRect(attacker, attacker.punchHand)
  const defenderBody = getBodyRect(defender)
  const defenderGloveL = getGloveRect(defender, 'left')
  const defenderGloveR = getGloveRect(defender, 'right')

  // Check glove-on-glove (blocked)
  if (rectsOverlap(punchGlove, defenderGloveL) || rectsOverlap(punchGlove, defenderGloveR)) {
    return { attacker: attackerIdx, defender: defenderIdx, points: 0, type: 'blocked' }
  }

  // Check glove-on-body (hit)
  if (rectsOverlap(punchGlove, defenderBody)) {
    const dx = Math.abs(attacker.x - defender.x)

    if (dx < MIN_PUNCH_RANGE) {
      return { attacker: attackerIdx, defender: defenderIdx, points: 0, type: 'whiff' }
    }

    const isPower = dx <= POWER_PUNCH_RANGE
    const points = isPower ? POWER_PUNCH_SCORE : LONG_PUNCH_SCORE

    // Knockback + stun — defender gets pushed, attacker recoils
    const knockDir = defender.x > attacker.x ? 1 : -1
    defender.knockbackVx = KNOCKBACK_FORCE * knockDir
    defender.stunFrames = STUN_FRAMES
    attacker.knockbackVx = KNOCKBACK_FORCE * -knockDir * 0.4 // recoil

    attacker.score += points

    return {
      attacker: attackerIdx,
      defender: defenderIdx,
      points,
      type: isPower ? 'power' : 'long',
    }
  }

  return null
}
