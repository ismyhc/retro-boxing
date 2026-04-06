import { Container, Graphics, Text } from 'pixi.js'
import { CANVAS_WIDTH, CANVAS_HEIGHT } from '../constants'

export interface TouchState {
  up: boolean
  down: boolean
  left: boolean
  right: boolean
  punch: boolean
}

const DPAD_RADIUS = 50
const DPAD_DEAD_ZONE = 10
const DPAD_CENTER_X = 80
const DPAD_CENTER_Y = CANVAS_HEIGHT - 90
const PUNCH_CENTER_X = CANVAS_WIDTH - 70
const PUNCH_CENTER_Y = CANVAS_HEIGHT - 90
const PUNCH_RADIUS = 40

export class TouchControls {
  container = new Container()
  private dpadBase = new Graphics()
  private dpadStick = new Graphics()
  private punchBtn = new Graphics()
  private punchLabel: Text

  private dpadTouchId: number | null = null
  private punchTouchId: number | null = null
  private dpadOriginX = DPAD_CENTER_X
  private dpadOriginY = DPAD_CENTER_Y
  private dpadDx = 0
  private dpadDy = 0
  private punchActive = false

  // Track canvas element for coordinate mapping
  private canvas: HTMLCanvasElement | null = null

  readonly isTouchDevice: boolean

  constructor() {
    this.isTouchDevice = 'ontouchstart' in window || navigator.maxTouchPoints > 0
    this.canvas = document.querySelector('canvas')

    // D-pad base (translucent circle)
    this.dpadBase.circle(DPAD_CENTER_X, DPAD_CENTER_Y, DPAD_RADIUS)
    this.dpadBase.fill({ color: 0xffffff, alpha: 0.08 })
    this.dpadBase.circle(DPAD_CENTER_X, DPAD_CENTER_Y, DPAD_RADIUS)
    this.dpadBase.stroke({ width: 2, color: 0xffffff, alpha: 0.15 })

    // Directional arrows
    this.drawArrows()

    this.container.addChild(this.dpadBase)

    // D-pad stick indicator
    this.dpadStick.circle(0, 0, 16)
    this.dpadStick.fill({ color: 0xffffff, alpha: 0.25 })
    this.dpadStick.x = DPAD_CENTER_X
    this.dpadStick.y = DPAD_CENTER_Y
    this.dpadStick.visible = false
    this.container.addChild(this.dpadStick)

    // Punch button
    this.punchBtn.circle(PUNCH_CENTER_X, PUNCH_CENTER_Y, PUNCH_RADIUS)
    this.punchBtn.fill({ color: 0xcc2222, alpha: 0.2 })
    this.punchBtn.circle(PUNCH_CENTER_X, PUNCH_CENTER_Y, PUNCH_RADIUS)
    this.punchBtn.stroke({ width: 2.5, color: 0xcc2222, alpha: 0.4 })
    this.container.addChild(this.punchBtn)

    this.punchLabel = new Text({
      text: 'PUNCH',
      style: {
        fontFamily: 'monospace',
        fontSize: 11,
        fill: 0xcc4444,
        fontWeight: 'bold',
      },
    })
    this.punchLabel.anchor.set(0.5)
    this.punchLabel.x = PUNCH_CENTER_X
    this.punchLabel.y = PUNCH_CENTER_Y
    this.container.addChild(this.punchLabel)

    this.container.visible = this.isTouchDevice
    this.container.alpha = 0.9

    if (this.isTouchDevice) {
      this.bindEvents()
    }
  }

  private drawArrows() {
    const g = this.dpadBase
    const cx = DPAD_CENTER_X
    const cy = DPAD_CENTER_Y
    const r = DPAD_RADIUS - 10
    const arrowSize = 6

    // Up arrow
    g.roundRect(cx - 2, cy - r - 2, 4, 12, 1)
    g.fill({ color: 0xffffff, alpha: 0.15 })

    // Down arrow
    g.roundRect(cx - 2, cy + r - 10, 4, 12, 1)
    g.fill({ color: 0xffffff, alpha: 0.15 })

    // Left arrow
    g.roundRect(cx - r - 2, cy - 2, 12, 4, 1)
    g.fill({ color: 0xffffff, alpha: 0.15 })

    // Right arrow
    g.roundRect(cx + r - 10, cy - 2, 12, 4, 1)
    g.fill({ color: 0xffffff, alpha: 0.15 })
  }

  bindToCanvas(canvas: HTMLCanvasElement) {
    this.canvas = canvas
  }

  private bindEvents() {
    const onTouchStart = (e: TouchEvent) => {
      e.preventDefault()
      for (let i = 0; i < e.changedTouches.length; i++) {
        const t = e.changedTouches[i]
        const pos = this.toGameCoords(t.clientX, t.clientY)

        if (pos.x < CANVAS_WIDTH / 2) {
          // Left side — d-pad
          this.dpadTouchId = t.identifier
          this.dpadOriginX = pos.x
          this.dpadOriginY = pos.y
          this.dpadDx = 0
          this.dpadDy = 0
          this.dpadStick.visible = true
          this.dpadStick.x = pos.x
          this.dpadStick.y = pos.y
        } else {
          // Right side — punch
          this.punchTouchId = t.identifier
          this.punchActive = true
          this.updatePunchVisual(true)
        }
      }
    }

    const onTouchMove = (e: TouchEvent) => {
      e.preventDefault()
      for (let i = 0; i < e.changedTouches.length; i++) {
        const t = e.changedTouches[i]
        if (t.identifier === this.dpadTouchId) {
          const pos = this.toGameCoords(t.clientX, t.clientY)
          this.dpadDx = pos.x - this.dpadOriginX
          this.dpadDy = pos.y - this.dpadOriginY

          // Clamp stick visual to radius
          const dist = Math.sqrt(this.dpadDx * this.dpadDx + this.dpadDy * this.dpadDy)
          const clamp = Math.min(dist, DPAD_RADIUS)
          if (dist > 0) {
            this.dpadStick.x = this.dpadOriginX + (this.dpadDx / dist) * clamp
            this.dpadStick.y = this.dpadOriginY + (this.dpadDy / dist) * clamp
          }
        }
      }
    }

    const onTouchEnd = (e: TouchEvent) => {
      for (let i = 0; i < e.changedTouches.length; i++) {
        const t = e.changedTouches[i]
        if (t.identifier === this.dpadTouchId) {
          this.dpadTouchId = null
          this.dpadDx = 0
          this.dpadDy = 0
          this.dpadStick.visible = false
          this.dpadStick.x = DPAD_CENTER_X
          this.dpadStick.y = DPAD_CENTER_Y
        }
        if (t.identifier === this.punchTouchId) {
          this.punchTouchId = null
          this.punchActive = false
          this.updatePunchVisual(false)
        }
      }
    }

    window.addEventListener('touchstart', onTouchStart, { passive: false })
    window.addEventListener('touchmove', onTouchMove, { passive: false })
    window.addEventListener('touchend', onTouchEnd)
    window.addEventListener('touchcancel', onTouchEnd)
  }

  private toGameCoords(clientX: number, clientY: number): { x: number; y: number } {
    if (this.canvas) {
      const rect = this.canvas.getBoundingClientRect()
      return {
        x: ((clientX - rect.left) / rect.width) * CANVAS_WIDTH,
        y: ((clientY - rect.top) / rect.height) * CANVAS_HEIGHT,
      }
    }
    return { x: clientX, y: clientY }
  }

  private updatePunchVisual(active: boolean) {
    this.punchBtn.clear()
    if (active) {
      this.punchBtn.circle(PUNCH_CENTER_X, PUNCH_CENTER_Y, PUNCH_RADIUS)
      this.punchBtn.fill({ color: 0xff4444, alpha: 0.4 })
      this.punchBtn.circle(PUNCH_CENTER_X, PUNCH_CENTER_Y, PUNCH_RADIUS)
      this.punchBtn.stroke({ width: 3, color: 0xff4444, alpha: 0.6 })
    } else {
      this.punchBtn.circle(PUNCH_CENTER_X, PUNCH_CENTER_Y, PUNCH_RADIUS)
      this.punchBtn.fill({ color: 0xcc2222, alpha: 0.2 })
      this.punchBtn.circle(PUNCH_CENTER_X, PUNCH_CENTER_Y, PUNCH_RADIUS)
      this.punchBtn.stroke({ width: 2.5, color: 0xcc2222, alpha: 0.4 })
    }
  }

  getState(): TouchState {
    if (!this.isTouchDevice) {
      return { up: false, down: false, left: false, right: false, punch: false }
    }

    const dist = Math.sqrt(this.dpadDx * this.dpadDx + this.dpadDy * this.dpadDy)

    let up = false, down = false, left = false, right = false

    if (dist > DPAD_DEAD_ZONE) {
      // Use angle to determine single direction (no diagonal)
      const angle = Math.atan2(this.dpadDy, this.dpadDx)
      // Right: -45 to 45, Down: 45 to 135, Left: 135 to -135, Up: -135 to -45
      if (angle > -Math.PI / 4 && angle <= Math.PI / 4) right = true
      else if (angle > Math.PI / 4 && angle <= 3 * Math.PI / 4) down = true
      else if (angle > -3 * Math.PI / 4 && angle <= -Math.PI / 4) up = true
      else left = true
    }

    return { up, down, left, right, punch: this.punchActive }
  }

  /** Returns true if any touch has happened this session */
  anyTouchActive(): boolean {
    return this.dpadTouchId !== null || this.punchTouchId !== null || this.punchActive
  }
}
