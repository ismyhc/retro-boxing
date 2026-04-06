import { Container, Graphics } from 'pixi.js'
import type { BoxerState } from '../types'
import {
  BOXER_BODY_WIDTH, BOXER_BODY_HEIGHT,
  GLOVE_SIZE, PUNCH_WINDUP_FRAMES, PUNCH_ACTIVE_FRAMES,
} from '../constants'
import { getGloveRect } from '../game/Boxer'

// Convert sub-pixels to screen pixels
const S = 1 / 100

export class BoxerRenderer {
  container = new Container()
  private arms = new Graphics()
  private bodyGfx = new Graphics()
  private gloveGfx = new Graphics()
  private skinColor: number
  private bodyColor: number
  private shortsColor: number
  private gloveColor: number
  private gloveBright: number

  constructor(
    skinColor: number,
    bodyColor: number,
    shortsColor: number,
    gloveColor: number,
    gloveBright: number,
  ) {
    this.skinColor = skinColor
    this.bodyColor = bodyColor
    this.shortsColor = shortsColor
    this.gloveColor = gloveColor
    this.gloveBright = gloveBright
    this.container.addChild(this.arms, this.bodyGfx, this.gloveGfx)
  }

  update(boxer: BoxerState) {
    this.arms.clear()
    this.bodyGfx.clear()
    this.gloveGfx.clear()

    const bx = boxer.x * S
    const by = boxer.y * S
    const bw = BOXER_BODY_WIDTH * S
    const bh = BOXER_BODY_HEIGHT * S

    const isStunned = boxer.stunFrames > 0
    const flashWhite = isStunned && boxer.stunFrames % 4 < 2
    const facingRight = boxer.facing === 'right'
    const fSign = facingRight ? 1 : -1

    // Glove positions
    const gloveL = getGloveRect(boxer, 'left')
    const gloveR = getGloveRect(boxer, 'right')
    const glLx = (gloveL.x + gloveL.width / 2) * S
    const glLy = (gloveL.y + gloveL.height / 2) * S
    const glRx = (gloveR.x + gloveR.width / 2) * S
    const glRy = (gloveR.y + gloveR.height / 2) * S

    // --- Arms (simple rects connecting shoulders to gloves) ---
    const armColor = flashWhite ? 0xffffff : this.skinColor
    const shoulderLx = bx + fSign * 4
    const shoulderLy = by - 6
    const shoulderRx = bx + fSign * 4
    const shoulderRy = by + 6

    this.drawArm(this.arms, shoulderLx, shoulderLy, glLx, glLy, armColor)
    this.drawArm(this.arms, shoulderRx, shoulderRy, glRx, glRy, armColor)

    // --- Body ---
    const g = this.bodyGfx
    const torsoColor = flashWhite ? 0xffffff : this.bodyColor
    const torsoW = bw * 0.8
    const torsoH = bh * 0.45
    const torsoX = bx - torsoW / 2 - fSign * 2
    const torsoY = by - torsoH / 2 + 4

    // Shadow
    g.roundRect(torsoX + 1, torsoY + 2, torsoW, torsoH, 3)
    g.fill({ color: 0x000000, alpha: 0.3 })

    // Torso
    g.roundRect(torsoX, torsoY, torsoW, torsoH, 3)
    g.fill(torsoColor)

    // Shorts
    const shortsColor = flashWhite ? 0xeeeeee : this.shortsColor
    const shortsW = torsoW * 1.05
    const shortsH = bh * 0.3
    const shortsX = bx - shortsW / 2 - fSign * 2
    const shortsY = torsoY + torsoH - 2
    g.roundRect(shortsX, shortsY, shortsW, shortsH, 2)
    g.fill(shortsColor)

    // Shorts stripe
    g.rect(shortsX + 2, shortsY + shortsH / 2 - 1, shortsW - 4, 2)
    g.fill({ color: 0xffffff, alpha: 0.2 })

    // Head
    const headColor = flashWhite ? 0xffffff : this.skinColor
    const headR = bw * 0.32
    const headX = bx + fSign * 3
    const headY = by - bh * 0.22

    // Head shadow
    g.circle(headX + 1, headY + 1, headR)
    g.fill({ color: 0x000000, alpha: 0.3 })

    // Head
    g.circle(headX, headY, headR)
    g.fill(headColor)

    // Hair — just a darker cap on top half using a rect clipped visually
    g.roundRect(headX - headR, headY - headR, headR * 2, headR, headR)
    g.fill({ color: 0x222222, alpha: 0.5 })

    // Eyes
    if (!flashWhite) {
      const eyeX = headX + fSign * 3
      const eyeY = headY - 1
      g.circle(eyeX - 2, eyeY, 1.2)
      g.fill(0x111111)
      g.circle(eyeX + 2, eyeY, 1.2)
      g.fill(0x111111)

      if (isStunned) {
        g.circle(headX + fSign * 2, headY + 4, 2)
        g.fill(0x111111)
      }
    }

    // --- Gloves ---
    this.drawGlove(this.gloveGfx, boxer, 'left', gloveL, flashWhite)
    this.drawGlove(this.gloveGfx, boxer, 'right', gloveR, flashWhite)
  }

  private drawArm(g: Graphics, x1: number, y1: number, x2: number, y2: number, color: number) {
    const dx = x2 - x1
    const dy = y2 - y1
    const len = Math.sqrt(dx * dx + dy * dy)
    if (len < 0.1) return

    // Draw arm as a series of small overlapping circles (no path issues)
    const steps = Math.ceil(len / 3)
    const armR = 1.8
    for (let i = 0; i <= steps; i++) {
      const t = i / steps
      g.circle(x1 + dx * t, y1 + dy * t, armR)
      g.fill(color)
    }
  }

  private drawGlove(
    g: Graphics,
    boxer: BoxerState,
    hand: 'left' | 'right',
    rect: { x: number; y: number; width: number; height: number },
    flashWhite: boolean,
  ) {
    const gx = rect.x * S
    const gy = rect.y * S
    const gw = GLOVE_SIZE * S
    const gh = GLOVE_SIZE * S

    const isActiveHand = boxer.punchHand === hand &&
      boxer.punchFrame > PUNCH_WINDUP_FRAMES &&
      boxer.punchFrame <= PUNCH_WINDUP_FRAMES + PUNCH_ACTIVE_FRAMES

    const color = flashWhite ? 0xffffff
      : isActiveHand ? this.gloveBright
      : this.gloveColor

    // Shadow
    g.roundRect(gx + 1, gy + 1, gw, gh, 3)
    g.fill({ color: 0x000000, alpha: 0.3 })

    // Glove
    g.roundRect(gx, gy, gw, gh, 3)
    g.fill(color)

    // Highlight
    g.roundRect(gx + 1, gy + 1, gw * 0.5, gh * 0.5, 2)
    g.fill({ color: 0xffffff, alpha: 0.2 })
  }
}
