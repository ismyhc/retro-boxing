import type { BoxerState, PlayerInput } from '../types'
import {
  BOXER_SPEED, KNOCKBACK_FRICTION,
  RING_LEFT, RING_RIGHT, RING_TOP, RING_BOTTOM,
  BOXER_BODY_WIDTH, BOXER_BODY_HEIGHT,
} from '../constants'

const PUNCH_MOVE_FACTOR = 0.4 // 40% speed while punching
const ROPE_BOUNCE = 300 // bounce-back force when hitting ropes
const ROPE_ESCAPE_BOOST = 1.4 // speed multiplier when moving away from ropes

export function updatePhysics(boxer: BoxerState, input: PlayerInput, opponent: BoxerState) {
  // Update facing — always face opponent
  if (opponent.x > boxer.x) {
    boxer.facing = 'right'
  } else {
    boxer.facing = 'left'
  }

  // Movement
  if (boxer.stunFrames > 0) {
    boxer.vx = 0
    boxer.vy = 0
  } else {
    const speedMult = boxer.punchFrame > 0 ? PUNCH_MOVE_FACTOR : 1
    const speed = BOXER_SPEED * speedMult

    boxer.vx = 0
    boxer.vy = 0
    if (input.left) boxer.vx = -speed
    else if (input.right) boxer.vx = speed

    if (input.up) boxer.vy = -speed
    else if (input.down) boxer.vy = speed

    // No diagonal: if both axes, zero vertical
    if (boxer.vx !== 0 && boxer.vy !== 0) {
      boxer.vy = 0
    }
  }

  // Check if near ropes — give speed boost when moving away from them
  const halfW = BOXER_BODY_WIDTH / 2
  const halfH = BOXER_BODY_HEIGHT / 2
  const ropeMargin = 400 // sub-pixels from rope edge
  const nearLeft = boxer.x - halfW < RING_LEFT + ropeMargin
  const nearRight = boxer.x + halfW > RING_RIGHT - ropeMargin
  const nearTop = boxer.y - halfH < RING_TOP + ropeMargin
  const nearBottom = boxer.y + halfH > RING_BOTTOM - ropeMargin

  if (nearLeft && boxer.vx > 0) boxer.vx *= ROPE_ESCAPE_BOOST
  if (nearRight && boxer.vx < 0) boxer.vx *= ROPE_ESCAPE_BOOST
  if (nearTop && boxer.vy > 0) boxer.vy *= ROPE_ESCAPE_BOOST
  if (nearBottom && boxer.vy < 0) boxer.vy *= ROPE_ESCAPE_BOOST

  // Apply knockback
  if (boxer.knockbackVx !== 0 || boxer.knockbackVy !== 0) {
    boxer.x += boxer.knockbackVx
    boxer.y += boxer.knockbackVy

    // Friction
    if (boxer.knockbackVx > 0) boxer.knockbackVx = Math.max(0, boxer.knockbackVx - KNOCKBACK_FRICTION)
    else if (boxer.knockbackVx < 0) boxer.knockbackVx = Math.min(0, boxer.knockbackVx + KNOCKBACK_FRICTION)
    if (boxer.knockbackVy > 0) boxer.knockbackVy = Math.max(0, boxer.knockbackVy - KNOCKBACK_FRICTION)
    else if (boxer.knockbackVy < 0) boxer.knockbackVy = Math.min(0, boxer.knockbackVy + KNOCKBACK_FRICTION)
  }

  // Apply velocity
  boxer.x += boxer.vx
  boxer.y += boxer.vy

  // Rope boundaries — clamp + bounce back
  let hitRope = false
  if (boxer.x - halfW < RING_LEFT) {
    boxer.x = RING_LEFT + halfW
    if (boxer.knockbackVx < 0) {
      boxer.knockbackVx = ROPE_BOUNCE // bounce off ropes
      hitRope = true
    }
  }
  if (boxer.x + halfW > RING_RIGHT) {
    boxer.x = RING_RIGHT - halfW
    if (boxer.knockbackVx > 0) {
      boxer.knockbackVx = -ROPE_BOUNCE
      hitRope = true
    }
  }
  if (boxer.y - halfH < RING_TOP) {
    boxer.y = RING_TOP + halfH
    if (boxer.knockbackVy < 0) {
      boxer.knockbackVy = ROPE_BOUNCE
      hitRope = true
    }
  }
  if (boxer.y + halfH > RING_BOTTOM) {
    boxer.y = RING_BOTTOM - halfH
    if (boxer.knockbackVy > 0) {
      boxer.knockbackVy = -ROPE_BOUNCE
      hitRope = true
    }
  }

  // Body-to-body collision — push apart equally
  const dx = boxer.x - opponent.x
  const dy = boxer.y - opponent.y
  const overlapX = BOXER_BODY_WIDTH - Math.abs(dx)
  const overlapY = BOXER_BODY_HEIGHT - Math.abs(dy)

  if (overlapX > 0 && overlapY > 0) {
    if (overlapX < overlapY) {
      const push = overlapX / 2
      boxer.x += dx > 0 ? push : -push
    } else {
      const push = overlapY / 2
      boxer.y += dy > 0 ? push : -push
    }
  }

  // Update animation state
  if (boxer.stunFrames > 0) {
    boxer.animState = 'stunned'
    boxer.stunFrames--
  } else if (boxer.punchFrame > 0) {
    boxer.animState = 'punching'
  } else if (boxer.vx !== 0 || boxer.vy !== 0) {
    boxer.animState = 'walking'
  } else {
    boxer.animState = 'idle'
  }

  // Tick punch cooldown
  if (boxer.punchCooldown > 0) boxer.punchCooldown--
}
