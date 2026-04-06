// All spatial values in sub-pixels (×100) for fixed-point determinism
export const RING_WIDTH = 480
export const RING_HEIGHT = 540
export const RING_PADDING = 48 // visual padding inside canvas for ropes

export const CANVAS_WIDTH = 480
export const CANVAS_HEIGHT = 540

// Physics (sub-pixels per frame)
export const BOXER_SPEED = 280
export const KNOCKBACK_FORCE = 700
export const KNOCKBACK_FRICTION = 70 // deceleration per frame

// Punch timing (frames)
export const PUNCH_COOLDOWN = 14 // ~233ms at 60fps
export const PUNCH_WINDUP_FRAMES = 2
export const PUNCH_ACTIVE_FRAMES = 8
export const PUNCH_RETRACT_FRAMES = 4
export const PUNCH_TOTAL_FRAMES = PUNCH_WINDUP_FRAMES + PUNCH_ACTIVE_FRAMES + PUNCH_RETRACT_FRAMES

// Stun
export const STUN_FRAMES = 12

// Punch distance thresholds (sub-pixels)
export const MAX_PUNCH_RANGE = 11000
export const POWER_PUNCH_RANGE = 6500
export const MIN_PUNCH_RANGE = 3200

// Scoring
export const KO_SCORE = 30
export const LONG_PUNCH_SCORE = 1
export const POWER_PUNCH_SCORE = 2

// Timer
export const ROUND_DURATION = 7200 // 2 min at 60fps
export const COUNTDOWN_DURATION = 180 // 3 seconds at 60fps

// Simulation
export const FIXED_TIMESTEP = 1000 / 60 // 16.67ms

// Boxer dimensions (sub-pixels)
// Body is ~28×34 screen pixels — substantial characters
export const BOXER_BODY_WIDTH = 2800
export const BOXER_BODY_HEIGHT = 3400
export const GLOVE_SIZE = 1100
export const GLOVE_OFFSET_X = 2000 // forward offset from body center
export const GLOVE_OFFSET_Y = 1300 // lateral offset (up/down from center)
export const PUNCH_EXTEND_DISTANCE = 2800 // how far glove extends when punching

// Ring boundaries (sub-pixels)
export const RING_LEFT = RING_PADDING * 100
export const RING_RIGHT = (RING_WIDTH - RING_PADDING) * 100
export const RING_TOP = (RING_PADDING + 20) * 100 // extra top margin for HUD
export const RING_BOTTOM = (RING_HEIGHT - RING_PADDING) * 100

// Network (for later)
export const INPUT_DELAY_FRAMES = 3
export const DESYNC_CHECK_INTERVAL = 60
