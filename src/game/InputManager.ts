import type { PlayerInput } from '../types'
import type { TouchState } from '../render/TouchControls'

export class InputManager {
  private keys = new Set<string>()
  private onDown: (e: KeyboardEvent) => void
  private onUp: (e: KeyboardEvent) => void
  private touchGetter: (() => TouchState) | null = null

  constructor() {
    this.onDown = (e: KeyboardEvent) => {
      this.keys.add(e.key.toLowerCase())
      if (e.key === ' ') e.preventDefault()
    }
    this.onUp = (e: KeyboardEvent) => {
      this.keys.delete(e.key.toLowerCase())
    }
    window.addEventListener('keydown', this.onDown)
    window.addEventListener('keyup', this.onUp)
  }

  setTouchSource(getter: () => TouchState) {
    this.touchGetter = getter
  }

  getP1Input(): PlayerInput {
    const touch = this.touchGetter?.() ?? { up: false, down: false, left: false, right: false, punch: false }

    return {
      up: this.keys.has('w') || touch.up,
      down: this.keys.has('s') || touch.down,
      left: this.keys.has('a') || touch.left,
      right: this.keys.has('d') || touch.right,
      punch: this.keys.has('enter') || touch.punch,
    }
  }

  getP2Input(): PlayerInput {
    return {
      up: this.keys.has('arrowup'),
      down: this.keys.has('arrowdown'),
      left: this.keys.has('arrowleft'),
      right: this.keys.has('arrowright'),
      punch: this.keys.has('enter'),
    }
  }

  destroy() {
    window.removeEventListener('keydown', this.onDown)
    window.removeEventListener('keyup', this.onUp)
  }
}
