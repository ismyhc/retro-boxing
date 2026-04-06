import type { BoxerState, PlayerInput } from '../types'
import { MAX_PUNCH_RANGE, MIN_PUNCH_RANGE, PUNCH_COOLDOWN } from '../constants'

type AIState = 'approach' | 'attack' | 'retreat' | 'dodge'

export class CPUBoxer {
  private aiState: AIState = 'approach'
  private stateTimer = 0
  private retreatDir = 0
  private dodgeDir = 0
  private reactionDelay = 8 // frames before responding
  private reactionTimer = 0

  update(self: BoxerState, opponent: BoxerState): PlayerInput {
    const input: PlayerInput = { up: false, down: false, left: false, right: false, punch: false }

    const dx = opponent.x - self.x
    const dy = opponent.y - self.y
    const dist = Math.abs(dx)
    const vertDist = Math.abs(dy)

    this.stateTimer--

    // State transitions
    switch (this.aiState) {
      case 'approach':
        if (dist < MAX_PUNCH_RANGE && vertDist < 1500) {
          this.aiState = 'attack'
          this.reactionTimer = this.reactionDelay
        }
        break

      case 'attack':
        if (this.reactionTimer > 0) {
          this.reactionTimer--
          break
        }
        if (dist > MAX_PUNCH_RANGE * 1.2) {
          this.aiState = 'approach'
        }
        // After punching, retreat briefly
        if (self.punchCooldown === PUNCH_COOLDOWN - 1) {
          this.aiState = 'retreat'
          this.stateTimer = 15 + Math.floor(Math.random() * 15)
          this.retreatDir = Math.random() > 0.5 ? 1 : -1
        }
        break

      case 'retreat':
        if (this.stateTimer <= 0) {
          // Sometimes dodge instead of approaching right away
          if (Math.random() > 0.5) {
            this.aiState = 'dodge'
            this.stateTimer = 20 + Math.floor(Math.random() * 20)
            this.dodgeDir = Math.random() > 0.5 ? 1 : -1
          } else {
            this.aiState = 'approach'
          }
        }
        break

      case 'dodge':
        if (this.stateTimer <= 0) {
          this.aiState = 'approach'
        }
        break
    }

    // Actions based on state
    switch (this.aiState) {
      case 'approach': {
        // Move toward opponent
        if (dist > MAX_PUNCH_RANGE * 0.7) {
          if (dx > 0) input.right = true
          else input.left = true
        }
        // Align vertically
        if (vertDist > 800) {
          if (dy > 0) input.down = true
          else input.up = true
        }
        break
      }

      case 'attack': {
        // Fine-tune position — get in punch range
        if (dist > MAX_PUNCH_RANGE * 0.8) {
          if (dx > 0) input.right = true
          else input.left = true
        } else if (dist < MIN_PUNCH_RANGE * 1.5) {
          // Too close, back up slightly
          if (dx > 0) input.left = true
          else input.right = true
        }

        // Align vertically for the hit
        if (vertDist > 600) {
          if (dy > 0) input.down = true
          else input.up = true
        }

        // Punch when aligned and in range
        if (dist > MIN_PUNCH_RANGE && dist < MAX_PUNCH_RANGE && vertDist < 1200) {
          if (self.punchCooldown === 0 && self.punchFrame === 0 && self.stunFrames === 0) {
            input.punch = true
          }
        }
        break
      }

      case 'retreat': {
        // Back away from opponent
        if (dx > 0) input.left = true
        else input.right = true
        // Move vertically to avoid counter
        if (this.retreatDir > 0) input.down = true
        else input.up = true
        break
      }

      case 'dodge': {
        // Strafe up/down to be hard to hit
        if (this.dodgeDir > 0) input.down = true
        else input.up = true
        // Flip dodge direction occasionally
        if (Math.random() < 0.03) this.dodgeDir *= -1
        break
      }
    }

    // React to being stunned — reset state
    if (self.stunFrames > 0) {
      this.aiState = 'retreat'
      this.stateTimer = 20
      this.retreatDir = Math.random() > 0.5 ? 1 : -1
    }

    return input
  }
}
