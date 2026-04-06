import { Container, Text, Graphics } from 'pixi.js'
import type { GameState } from '../types'
import { CANVAS_WIDTH, CANVAS_HEIGHT, KO_SCORE } from '../constants'

export class HUDRenderer {
  container = new Container()
  private p1Score: Text
  private p2Score: Text
  private timer: Text
  private p1Bar: Graphics
  private p2Bar: Graphics
  private countdownText: Text
  private bannerContainer: Container
  private bannerText: Text
  private bannerSub: Text
  private bannerBg: Graphics
  private bannerShown = false
  private bannerAge = 0

  // HUD bar background
  private hudBg: Graphics
  private opponentLabel: string
  private localPlayerIdx: 0 | 1

  constructor(opponentLabel = 'CPU', localPlayerIdx: 0 | 1 = 0) {
    this.opponentLabel = opponentLabel
    this.localPlayerIdx = localPlayerIdx
    const leftLabel = localPlayerIdx === 0 ? 'YOU' : opponentLabel
    const rightLabel = localPlayerIdx === 0 ? opponentLabel : 'YOU'
    const leftIsYou = localPlayerIdx === 0
    const rightIsYou = localPlayerIdx === 1
    // Dark HUD strip at top
    this.hudBg = new Graphics()
    this.hudBg.rect(0, 0, CANVAS_WIDTH, 44)
    this.hudBg.fill({ color: 0x000000, alpha: 0.6 })
    this.hudBg.rect(0, 44, CANVAS_WIDTH, 1)
    this.hudBg.fill({ color: 0xffffff, alpha: 0.08 })
    this.container.addChild(this.hudBg)

    const scoreStyle = {
      fontFamily: 'monospace',
      fontSize: 22,
      fontWeight: 'bold' as const,
    }

    // Left label (corresponds to boxer[0])
    const p1Label = new Text({
      text: leftLabel,
      style: { fontFamily: 'monospace', fontSize: 9, fill: leftIsYou ? 0xffcc00 : 0xcc6666, fontWeight: 'bold' as const },
    })
    p1Label.x = 14
    p1Label.y = 4
    this.container.addChild(p1Label)

    // Left score (boxer[0])
    this.p1Score = new Text({ text: '00', style: { ...scoreStyle, fill: 0x4488ff } })
    this.p1Score.x = 14
    this.p1Score.y = 13
    this.container.addChild(this.p1Score)

    // Right label (corresponds to boxer[1])
    const p2Label = new Text({
      text: rightLabel,
      style: { fontFamily: 'monospace', fontSize: 9, fill: rightIsYou ? 0xffcc00 : 0xcc6666, fontWeight: 'bold' as const },
    })
    p2Label.anchor.set(1, 0)
    p2Label.x = CANVAS_WIDTH - 14
    p2Label.y = 4
    this.container.addChild(p2Label)

    // P2 score
    this.p2Score = new Text({ text: '00', style: { ...scoreStyle, fill: 0xff4444 } })
    this.p2Score.anchor.set(1, 0)
    this.p2Score.x = CANVAS_WIDTH - 14
    this.p2Score.y = 13
    this.container.addChild(this.p2Score)

    // Timer (center)
    this.timer = new Text({
      text: '2:00',
      style: { fontFamily: 'monospace', fontSize: 20, fill: 0xffffff, fontWeight: 'bold' as const },
    })
    this.timer.anchor.set(0.5, 0)
    this.timer.x = CANVAS_WIDTH / 2
    this.timer.y = 6
    this.container.addChild(this.timer)

    // Score bars
    this.p1Bar = new Graphics()
    this.p1Bar.y = 36
    this.container.addChild(this.p1Bar)

    this.p2Bar = new Graphics()
    this.p2Bar.y = 36
    this.container.addChild(this.p2Bar)

    // Countdown overlay
    this.countdownText = new Text({
      text: '',
      style: {
        fontFamily: 'monospace',
        fontSize: 64,
        fontWeight: 'bold',
        fill: 0xffcc00,
      },
    })
    this.countdownText.anchor.set(0.5)
    this.countdownText.x = CANVAS_WIDTH / 2
    this.countdownText.y = CANVAS_HEIGHT / 2
    this.countdownText.visible = false
    this.container.addChild(this.countdownText)

    // KO / Decision banner (overlaid during endgame)
    this.bannerContainer = new Container()
    this.bannerContainer.visible = false

    this.bannerBg = new Graphics()
    this.bannerContainer.addChild(this.bannerBg)

    this.bannerText = new Text({
      text: '',
      style: {
        fontFamily: 'monospace',
        fontSize: 72,
        fontWeight: 'bold',
        fill: 0xffffff,
      },
    })
    this.bannerText.anchor.set(0.5)
    this.bannerText.x = CANVAS_WIDTH / 2
    this.bannerText.y = CANVAS_HEIGHT / 2 - 10
    this.bannerContainer.addChild(this.bannerText)

    this.bannerSub = new Text({
      text: '',
      style: {
        fontFamily: 'monospace',
        fontSize: 20,
        fontWeight: 'bold',
        fill: 0xffffff,
      },
    })
    this.bannerSub.anchor.set(0.5)
    this.bannerSub.x = CANVAS_WIDTH / 2
    this.bannerSub.y = CANVAS_HEIGHT / 2 + 40
    this.bannerContainer.addChild(this.bannerSub)

    this.container.addChild(this.bannerContainer)
  }

  update(state: GameState) {
    this.p1Score.text = String(state.boxers[0].score).padStart(2, '0')
    this.p2Score.text = String(state.boxers[1].score).padStart(2, '0')

    // Timer
    const totalSec = Math.ceil(state.timer / 60)
    const min = Math.floor(totalSec / 60)
    const sec = totalSec % 60
    this.timer.text = `${min}:${String(sec).padStart(2, '0')}`

    // Flash timer when low
    if (state.status === 'fighting' && totalSec <= 10) {
      this.timer.style.fill = totalSec % 2 === 0 ? 0xff4444 : 0xffffff
    } else {
      this.timer.style.fill = 0xffffff
    }

    // Score bars
    const barWidth = 120
    const barHeight = 5

    this.p1Bar.clear()
    // Background
    this.p1Bar.roundRect(14, 0, barWidth, barHeight, 2)
    this.p1Bar.fill(0x112244)
    // Fill
    const p1fill = barWidth * Math.min(state.boxers[0].score / KO_SCORE, 1)
    if (p1fill > 0) {
      this.p1Bar.roundRect(14, 0, p1fill, barHeight, 2)
      this.p1Bar.fill(0x4488ff)
    }

    this.p2Bar.clear()
    const p2x = CANVAS_WIDTH - 14 - barWidth
    this.p2Bar.roundRect(p2x, 0, barWidth, barHeight, 2)
    this.p2Bar.fill(0x441122)
    const p2fill = barWidth * Math.min(state.boxers[1].score / KO_SCORE, 1)
    if (p2fill > 0) {
      this.p2Bar.roundRect(p2x + barWidth - p2fill, 0, p2fill, barHeight, 2)
      this.p2Bar.fill(0xff4444)
    }

    // Countdown
    if (state.status === 'countdown') {
      const secs = Math.ceil(state.countdownTimer / 60)
      if (secs > 0) {
        this.countdownText.text = String(secs)
        this.countdownText.style.fill = 0xffffff
        this.countdownText.style.fontSize = 64
      } else {
        this.countdownText.text = 'FIGHT!'
        this.countdownText.style.fill = 0xffcc00
        this.countdownText.style.fontSize = 52
      }
      // Scale pulse
      const frac = (state.countdownTimer % 60) / 60
      this.countdownText.scale.set(0.8 + frac * 0.4)
      this.countdownText.visible = true
    } else {
      this.countdownText.visible = false
    }

    // KO / Decision / Tie banner
    const isOver = state.status === 'ko' || state.status === 'decision' || state.status === 'tie'
    if (isOver && !this.bannerShown) {
      this.bannerShown = true
      this.bannerAge = 0
      this.showBanner(state)
    }
    if (isOver) {
      this.bannerAge++
      this.animateBanner()
    }
    if (!isOver) {
      this.bannerShown = false
      this.bannerContainer.visible = false
    }
  }

  private showBanner(state: GameState) {
    this.bannerContainer.visible = true

    // Background overlay
    this.bannerBg.clear()
    this.bannerBg.rect(0, CANVAS_HEIGHT / 2 - 60, CANVAS_WIDTH, 120)
    this.bannerBg.fill({ color: 0x000000, alpha: 0.7 })

    const youWon = state.winner === this.localPlayerIdx
    const winnerName = youWon ? 'YOU WIN!' : `${this.opponentLabel} WINS`
    const winnerColor = youWon ? 0x44ff44 : 0xff4444

    if (state.status === 'ko') {
      this.bannerText.text = 'K.O.!'
      this.bannerText.style.fill = 0xff2222
      this.bannerSub.text = winnerName
      this.bannerSub.style.fill = winnerColor
    } else if (state.status === 'decision') {
      this.bannerText.text = 'DECISION'
      this.bannerText.style.fill = 0xffcc00
      this.bannerText.style.fontSize = 52
      this.bannerSub.text = winnerName
      this.bannerSub.style.fill = winnerColor
    } else {
      this.bannerText.text = 'DRAW'
      this.bannerText.style.fill = 0xaaaaaa
      this.bannerSub.text = ''
    }
  }

  private animateBanner() {
    // Slam-in effect: scale from large to 1.0 over first 15 frames
    if (this.bannerAge < 15) {
      const t = this.bannerAge / 15
      const scale = 1 + (1 - t) * 1.5
      this.bannerText.scale.set(scale)
      this.bannerText.alpha = t
      this.bannerSub.alpha = 0
    } else {
      this.bannerText.scale.set(1)
      this.bannerText.alpha = 1
      // Fade in subtitle
      const subT = Math.min((this.bannerAge - 15) / 10, 1)
      this.bannerSub.alpha = subT
    }
  }

  reset() {
    this.bannerShown = false
    this.bannerContainer.visible = false
  }
}
