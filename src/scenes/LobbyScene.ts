import { Container, Text, Graphics } from 'pixi.js'
import type { Scene, SceneManager } from './SceneManager'
import { CANVAS_WIDTH, CANVAS_HEIGHT } from '../constants'
import { NetworkManager } from '../net/NetworkManager'

const MATCHMAKING_TIMEOUT = 30000

export class LobbyScene implements Scene {
  container = new Container()
  private manager: SceneManager
  private networkManager!: NetworkManager
  private statusText!: Text
  private timerText!: Text
  private dotsText!: Text
  private elapsed = 0
  private searching = true
  private resolved = false
  private onKeyDown: ((e: KeyboardEvent) => void) | null = null
  private onTap: ((e: TouchEvent) => void) | null = null

  constructor(manager: SceneManager) {
    this.manager = manager
  }

  enter() {
    this.elapsed = 0
    this.searching = true
    this.resolved = false

    const bg = new Graphics()
    bg.rect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT)
    bg.fill(0x0c0814)
    this.container.addChild(bg)

    const accent = new Graphics()
    accent.rect(0, 0, CANVAS_WIDTH, 3)
    accent.fill(0xffcc00)
    this.container.addChild(accent)

    const title = new Text({
      text: 'FIND MATCH',
      style: { fontFamily: 'monospace', fontSize: 28, fontWeight: 'bold', fill: 0xffcc00, letterSpacing: 4 },
    })
    title.anchor.set(0.5)
    title.x = CANVAS_WIDTH / 2
    title.y = 120
    this.container.addChild(title)

    const spinnerBg = new Graphics()
    spinnerBg.circle(CANVAS_WIDTH / 2, CANVAS_HEIGHT / 2 - 20, 50)
    spinnerBg.stroke({ width: 3, color: 0xffffff, alpha: 0.1 })
    this.container.addChild(spinnerBg)

    this.timerText = new Text({
      text: '30',
      style: { fontFamily: 'monospace', fontSize: 36, fontWeight: 'bold', fill: 0xffffff },
    })
    this.timerText.anchor.set(0.5)
    this.timerText.x = CANVAS_WIDTH / 2
    this.timerText.y = CANVAS_HEIGHT / 2 - 20
    this.container.addChild(this.timerText)

    this.statusText = new Text({
      text: 'Searching for opponent...',
      style: { fontFamily: 'monospace', fontSize: 14, fill: 0xaaaaaa },
    })
    this.statusText.anchor.set(0.5)
    this.statusText.x = CANVAS_WIDTH / 2
    this.statusText.y = CANVAS_HEIGHT / 2 + 50
    this.container.addChild(this.statusText)

    this.dotsText = new Text({
      text: '',
      style: { fontFamily: 'monospace', fontSize: 14, fill: 0xaaaaaa },
    })
    this.dotsText.x = CANVAS_WIDTH / 2 + 95
    this.dotsText.y = CANVAS_HEIGHT / 2 + 43
    this.container.addChild(this.dotsText)

    const cancel = new Text({
      text: 'ESC or tap to cancel',
      style: { fontFamily: 'monospace', fontSize: 11, fill: 0x555555 },
    })
    cancel.anchor.set(0.5)
    cancel.x = CANVAS_WIDTH / 2
    cancel.y = CANVAS_HEIGHT / 2 + 100
    this.container.addChild(cancel)

    this.onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') this.cancelSearch()
    }
    window.addEventListener('keydown', this.onKeyDown)

    this.onTap = (e: TouchEvent) => {
      e.preventDefault()
      this.cancelSearch()
    }
    window.addEventListener('touchstart', this.onTap, { passive: false })

    // Create network manager (reuses singleton signaling connection)
    this.networkManager = new NetworkManager()
    this.networkManager.on((event) => {
      if (this.resolved) return
      if (event.type === 'connected') {
        this.resolved = true
        this.searching = false
        this.networkManager.clearListeners()
        this.manager.switchTo('fight', {
          mode: 'online',
          network: this.networkManager,
          isHost: event.isHost,
        })
      } else if (event.type === 'input' || event.type === 'gameover') {
        // Receiving game data means peer is already playing
        this.resolved = true
        this.searching = false
        this.networkManager.clearListeners()
        this.manager.switchTo('fight', {
          mode: 'online',
          network: this.networkManager,
          isHost: false,
        })
      } else if (event.type === 'error') {
        this.resolved = true
        this.fallbackToCPU()
      }
    })

    this.networkManager.startMatchmaking()
  }

  update(dtMs: number) {
    this.elapsed += dtMs

    if (this.searching) {
      const dotCount = Math.floor(this.elapsed / 500) % 4
      this.dotsText.text = '.'.repeat(dotCount)

      if (this.networkManager.connecting) {
        this.statusText.text = 'Connecting to opponent'
      }

      const remaining = Math.max(0, Math.ceil((MATCHMAKING_TIMEOUT - this.elapsed) / 1000))
      this.timerText.text = String(remaining)
      if (remaining <= 3) {
        this.timerText.style.fill = remaining % 2 === 0 ? 0xff4444 : 0xffffff
      }
    }

    if (this.elapsed >= MATCHMAKING_TIMEOUT && !this.resolved) {
      this.resolved = true
      this.searching = false
      this.fallbackToCPU()
    }
  }

  private fallbackToCPU() {
    this.networkManager.cleanup()
    this.manager.switchTo('fight', { mode: 'cpu' })
  }

  private cancelSearch() {
    this.resolved = true
    this.networkManager.cleanup()
    this.manager.switchTo('title')
  }

  exit() {
    if (this.onKeyDown) {
      window.removeEventListener('keydown', this.onKeyDown)
      this.onKeyDown = null
    }
    if (this.onTap) {
      window.removeEventListener('touchstart', this.onTap)
      this.onTap = null
    }
    this.container.removeChildren()
  }
}
