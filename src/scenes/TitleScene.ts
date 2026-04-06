import { Container, Text, Graphics } from 'pixi.js'
import type { Scene, SceneManager } from './SceneManager'
import { CANVAS_WIDTH, CANVAS_HEIGHT, PUNCH_TOTAL_FRAMES } from '../constants'
import { BoxerRenderer } from '../render/BoxerRenderer'
import { createBoxerState } from '../game/Boxer'
import { sound } from '../audio/SoundManager'

export class TitleScene implements Scene {
  container = new Container()
  private manager: SceneManager
  private onKeyDown: ((e: KeyboardEvent) => void) | null = null
  private onTap: ((e: TouchEvent) => void) | null = null
  private onPointerDown: ((e: PointerEvent) => void) | null = null
  private elapsed = 0
  private promptText!: Text
  private selectedOption = 0 // 0 = VS CPU, 1 = FIND MATCH
  private menuOptions: Text[] = []
  private selector!: Graphics
  private p1Renderer!: BoxerRenderer
  private p2Renderer!: BoxerRenderer
  private p1State!: ReturnType<typeof createBoxerState>
  private p2State!: ReturnType<typeof createBoxerState>

  constructor(manager: SceneManager) {
    this.manager = manager
  }

  enter() {
    this.elapsed = 0

    // Dark background
    const bg = new Graphics()
    bg.rect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT)
    bg.fill(0x0c0814)
    this.container.addChild(bg)

    // Spotlight glow behind boxers
    const glow = new Graphics()
    glow.circle(CANVAS_WIDTH / 2, 310, 140)
    glow.fill({ color: 0x331a00, alpha: 0.3 })
    glow.circle(CANVAS_WIDTH / 2, 310, 80)
    glow.fill({ color: 0x442200, alpha: 0.2 })
    this.container.addChild(glow)

    // Top accent line
    const accent = new Graphics()
    accent.rect(40, 60, CANVAS_WIDTH - 80, 2)
    accent.fill(0xcc3333)
    accent.rect(40, 64, CANVAS_WIDTH - 80, 1)
    accent.fill({ color: 0xcc3333, alpha: 0.3 })
    this.container.addChild(accent)

    // "RETRO"
    const retro = new Text({
      text: 'R E T R O',
      style: {
        fontFamily: 'monospace',
        fontSize: 18,
        fill: 0xcc3333,
        fontWeight: 'bold',
        letterSpacing: 10,
      },
    })
    retro.anchor.set(0.5)
    retro.x = CANVAS_WIDTH / 2
    retro.y = 110
    this.container.addChild(retro)

    // "BOXING" shadow
    const boxingShadow = new Text({
      text: 'BOXING',
      style: {
        fontFamily: 'monospace',
        fontSize: 56,
        fill: 0x664400,
        fontWeight: 'bold',
        letterSpacing: 8,
      },
    })
    boxingShadow.anchor.set(0.5)
    boxingShadow.x = CANVAS_WIDTH / 2 + 2
    boxingShadow.y = 162
    this.container.addChild(boxingShadow)

    // "BOXING"
    const boxing = new Text({
      text: 'BOXING',
      style: {
        fontFamily: 'monospace',
        fontSize: 56,
        fill: 0xffcc00,
        fontWeight: 'bold',
        letterSpacing: 8,
      },
    })
    boxing.anchor.set(0.5)
    boxing.x = CANVAS_WIDTH / 2
    boxing.y = 160
    this.container.addChild(boxing)

    // Bottom accent line
    const accent2 = new Graphics()
    accent2.rect(40, 200, CANVAS_WIDTH - 80, 2)
    accent2.fill(0xcc3333)
    accent2.rect(40, 204, CANVAS_WIDTH - 80, 1)
    accent2.fill({ color: 0xcc3333, alpha: 0.3 })
    this.container.addChild(accent2)

    // Mini ring floor behind the boxers
    const ringFloor = new Graphics()
    ringFloor.roundRect(100, 250, 280, 140, 4)
    ringFloor.fill(0x2c4a6e)
    // Ropes
    ringFloor.roundRect(97, 247, 286, 146, 4)
    ringFloor.stroke({ width: 2, color: 0xdddddd })
    ringFloor.roundRect(93, 243, 294, 154, 4)
    ringFloor.stroke({ width: 2, color: 0xcc2222 })
    this.container.addChild(ringFloor)

    // Actual boxer renderers — facing each other, will animate
    this.p1State = createBoxerState(17000, 32000, 'right')
    this.p2State = createBoxerState(31000, 32000, 'left')

    this.p1Renderer = new BoxerRenderer(0xd4a574, 0x2255bb, 0x1144aa, 0xcc3333, 0xff5555)
    this.p2Renderer = new BoxerRenderer(0x8b6040, 0xcc2222, 0xaa1111, 0x2266dd, 0x4488ff)

    this.p1Renderer.update(this.p1State)
    this.p2Renderer.update(this.p2State)

    this.container.addChild(this.p1Renderer.container)
    this.container.addChild(this.p2Renderer.container)

    // Menu options
    this.selectedOption = 0
    this.menuOptions = []

    const menuY = 420
    const menuGap = 36

    const optionStyle = {
      fontFamily: 'monospace' as const,
      fontSize: 16,
      fontWeight: 'bold' as const,
      letterSpacing: 3,
    }

    const opt0 = new Text({
      text: 'VS  CPU',
      style: { ...optionStyle, fill: 0xffffff },
    })
    opt0.anchor.set(0.5)
    opt0.x = CANVAS_WIDTH / 2
    opt0.y = menuY
    this.container.addChild(opt0)
    this.menuOptions.push(opt0)

    const opt1 = new Text({
      text: 'FIND  MATCH',
      style: { ...optionStyle, fill: 0xffffff },
    })
    opt1.anchor.set(0.5)
    opt1.x = CANVAS_WIDTH / 2
    opt1.y = menuY + menuGap
    this.container.addChild(opt1)
    this.menuOptions.push(opt1)

    // Selector arrow
    this.selector = new Graphics()
    this.container.addChild(this.selector)
    this.updateSelector()

    // Prompt
    this.promptText = new Text({
      text: '↑↓ Navigate  •  SPACE Select  •  Or tap',
      style: {
        fontFamily: 'monospace',
        fontSize: 10,
        fill: 0x555566,
      },
    })
    this.promptText.anchor.set(0.5)
    this.promptText.x = CANVAS_WIDTH / 2
    this.promptText.y = 506
    this.container.addChild(this.promptText)

    this.onKeyDown = (e: KeyboardEvent) => {
      // Init audio on first user interaction
      sound.init()
      sound.resume()
      sound.playMusic('title')
      if (e.key === ' ') {
        sound.menuSelect()
        this.selectOption()
      } else if (e.key === 'ArrowUp') {
        sound.menuNav()
        this.selectedOption = 0
        this.updateSelector()
      } else if (e.key === 'ArrowDown') {
        sound.menuNav()
        this.selectedOption = 1
        this.updateSelector()
      }
    }
    window.addEventListener('keydown', this.onKeyDown)

    // Start music on first interaction of any kind (mouse click, etc.)
    this.onPointerDown = () => {
      sound.init()
      sound.resume()
      sound.playMusic('title')
    }
    window.addEventListener('pointerdown', this.onPointerDown)

    // Touch: tap on options
    this.onTap = (e: TouchEvent) => {
      e.preventDefault()
      sound.init()
      sound.resume()
      sound.playMusic('title')
      const canvas = document.querySelector('canvas')
      if (!canvas) return
      const rect = canvas.getBoundingClientRect()
      const t = e.changedTouches[0]
      const y = ((t.clientY - rect.top) / rect.height) * CANVAS_HEIGHT

      if (y >= menuY - 15 && y < menuY + 15) {
        this.selectedOption = 0
        this.updateSelector()
        sound.menuSelect()
        this.selectOption()
      } else if (y >= menuY + menuGap - 15 && y < menuY + menuGap + 15) {
        this.selectedOption = 1
        this.updateSelector()
        sound.menuSelect()
        this.selectOption()
      }
    }
    window.addEventListener('touchstart', this.onTap, { passive: false })
  }

  private updateSelector() {
    this.selector.clear()
    const opt = this.menuOptions[this.selectedOption]
    const y = opt.y
    const halfW = opt.width / 2 + 20

    // Arrow indicators
    this.selector.roundRect(
      CANVAS_WIDTH / 2 - halfW - 14, y - 6,
      8, 12, 2
    )
    this.selector.fill(0xffcc00)
    this.selector.roundRect(
      CANVAS_WIDTH / 2 + halfW + 6, y - 6,
      8, 12, 2
    )
    this.selector.fill(0xffcc00)

    // Highlight selected, dim other
    for (let i = 0; i < this.menuOptions.length; i++) {
      this.menuOptions[i].style.fill = i === this.selectedOption ? 0xffcc00 : 0x555566
    }
  }

  private selectOption() {
    if (this.selectedOption === 0) {
      this.manager.switchTo('fight', { mode: 'cpu' })
    } else {
      this.manager.switchTo('lobby')
    }
  }

  update(dtMs: number) {
    this.elapsed += dtMs
    const pulse = 0.5 + 0.5 * Math.sin(this.elapsed / 400)
    this.promptText.alpha = 0.4 + pulse * 0.6

    // Animate boxers — random punches
    for (const boxer of [this.p1State, this.p2State]) {
      if (boxer.punchFrame > 0) {
        boxer.punchFrame++
        if (boxer.punchFrame > PUNCH_TOTAL_FRAMES) {
          boxer.punchFrame = 0
        }
      } else if (Math.random() < 0.02) {
        // ~2% chance per frame to throw a punch
        boxer.punchFrame = 1
        boxer.punchHand = boxer.punchHand === 'left' ? 'right' : 'left'
      }
    }

    this.p1Renderer.update(this.p1State)
    this.p2Renderer.update(this.p2State)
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
    if (this.onPointerDown) {
      window.removeEventListener('pointerdown', this.onPointerDown)
      this.onPointerDown = null
    }
    this.container.removeChildren()
  }
}
