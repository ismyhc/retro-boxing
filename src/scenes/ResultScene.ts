import { Container, Text, Graphics } from 'pixi.js'
import type { Scene, SceneManager } from './SceneManager'
import type { GameStatus, PlayerIndex } from '../types'
import { CANVAS_WIDTH, CANVAS_HEIGHT } from '../constants'
import type { NetworkManager } from '../net/NetworkManager'
import { sound } from '../audio/SoundManager'

interface ResultData {
  status: GameStatus
  winner: PlayerIndex | null
  scores: [number, number]
  mode?: 'cpu' | 'online'
  network?: NetworkManager
  localPlayerIdx?: PlayerIndex
}

export class ResultScene implements Scene {
  container = new Container()
  private manager: SceneManager
  private onKeyDown: ((e: KeyboardEvent) => void) | null = null
  private onTap: ((e: TouchEvent) => void) | null = null
  private fightData: ResultData | null = null
  private elapsed = 0
  private promptText!: Text

  constructor(manager: SceneManager) {
    this.manager = manager
  }

  enter(data: ResultData) {
    this.elapsed = 0
    this.fightData = data
    sound.playMusic('gameover')

    // Background
    const bg = new Graphics()
    bg.rect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT)
    bg.fill(0x0c0814)
    this.container.addChild(bg)

    // Top accent
    const accent = new Graphics()
    accent.rect(0, 0, CANVAS_WIDTH, 3)
    if (data.status === 'ko') accent.fill(0xff2222)
    else if (data.status === 'decision') accent.fill(0xffcc00)
    else accent.fill(0x666666)
    this.container.addChild(accent)

    // Result banner
    let bannerText = ''
    let bannerColor = 0xffffff
    let bannerSize = 56
    if (data.status === 'ko') {
      bannerText = 'K.O.!'
      bannerColor = 0xff2222
      bannerSize = 64
    } else if (data.status === 'decision') {
      bannerText = 'DECISION'
      bannerColor = 0xffcc00
      bannerSize = 48
    } else {
      bannerText = 'DRAW'
      bannerColor = 0x888888
      bannerSize = 56
    }

    // Banner shadow
    const bannerShadow = new Text({
      text: bannerText,
      style: {
        fontFamily: 'monospace',
        fontSize: bannerSize,
        fontWeight: 'bold',
        fill: 0x000000,
      },
    })
    bannerShadow.anchor.set(0.5)
    bannerShadow.x = CANVAS_WIDTH / 2 + 2
    bannerShadow.y = 102
    this.container.addChild(bannerShadow)

    const banner = new Text({
      text: bannerText,
      style: {
        fontFamily: 'monospace',
        fontSize: bannerSize,
        fontWeight: 'bold',
        fill: bannerColor,
      },
    })
    banner.anchor.set(0.5)
    banner.x = CANVAS_WIDTH / 2
    banner.y = 100
    this.container.addChild(banner)

    // Divider
    const div = new Graphics()
    div.rect(60, 150, CANVAS_WIDTH - 120, 1)
    div.fill({ color: 0xffffff, alpha: 0.1 })
    this.container.addChild(div)

    // Determine labels relative to local player
    const localIdx = data.localPlayerIdx ?? 0
    const remoteIdx = localIdx === 0 ? 1 : 0
    const opponentName = data.mode === 'online' ? 'OPPONENT' : 'CPU'
    const localLabel = 'YOU'
    const remoteLabel = opponentName
    const youWon = data.winner === localIdx

    // Winner text
    if (data.winner !== null) {
      const winnerName = youWon ? 'YOU  WIN!' : `${opponentName}  WINS`
      const winnerColor = youWon ? 0x44ff44 : 0xff4444
      const winner = new Text({
        text: winnerName,
        style: {
          fontFamily: 'monospace',
          fontSize: 22,
          fontWeight: 'bold',
          fill: winnerColor,
          letterSpacing: 3,
        },
      })
      winner.anchor.set(0.5)
      winner.x = CANVAS_WIDTH / 2
      winner.y = 190
      this.container.addChild(winner)
    }

    // Score cards — local player on the left
    const cardY = 240
    const cardW = 140
    const cardH = 120
    const gap = 40

    // YOU card (left)
    this.drawScoreCard(
      CANVAS_WIDTH / 2 - gap / 2 - cardW, cardY, cardW, cardH,
      localLabel, data.scores[localIdx], 0x4488ff, 0x112244,
      data.winner === localIdx,
    )

    // VS
    const vsText = new Text({
      text: 'VS',
      style: { fontFamily: 'monospace', fontSize: 14, fill: 0x555555, fontWeight: 'bold' as const },
    })
    vsText.anchor.set(0.5)
    vsText.x = CANVAS_WIDTH / 2
    vsText.y = cardY + cardH / 2
    this.container.addChild(vsText)

    // OPPONENT card (right)
    this.drawScoreCard(
      CANVAS_WIDTH / 2 + gap / 2, cardY, cardW, cardH,
      remoteLabel, data.scores[remoteIdx], 0xff4444, 0x441122,
      data.winner === remoteIdx,
    )

    // Bottom divider
    const div2 = new Graphics()
    div2.rect(60, 400, CANVAS_WIDTH - 120, 1)
    div2.fill({ color: 0xffffff, alpha: 0.1 })
    this.container.addChild(div2)

    // Prompt
    this.promptText = new Text({
      text: '[ TAP TO CONTINUE ]',
      style: {
        fontFamily: 'monospace',
        fontSize: 15,
        fill: 0xffcc00,
        fontWeight: 'bold',
        letterSpacing: 2,
      },
    })
    this.promptText.anchor.set(0.5)
    this.promptText.x = CANVAS_WIDTH / 2
    this.promptText.y = 450
    this.container.addChild(this.promptText)

    this.onKeyDown = (e: KeyboardEvent) => {
      if (e.key === ' ' || e.key === 'Escape') {
        this.backToTitle()
      }
    }
    window.addEventListener('keydown', this.onKeyDown)

    this.onTap = (e: TouchEvent) => {
      e.preventDefault()
      this.backToTitle()
    }
    window.addEventListener('touchstart', this.onTap, { passive: false })
  }

  private drawScoreCard(
    x: number, y: number, w: number, h: number,
    label: string, score: number,
    accentColor: number, bgColor: number,
    isWinner: boolean,
  ) {
    const card = new Graphics()

    // Card background
    card.roundRect(x, y, w, h, 6)
    card.fill(bgColor)

    // Winner border glow
    if (isWinner) {
      card.roundRect(x - 1, y - 1, w + 2, h + 2, 7)
      card.stroke({ width: 2, color: accentColor, alpha: 0.6 })
    }

    // Top accent stripe
    card.rect(x, y, w, 3)
    card.fill(accentColor)

    this.container.addChild(card)

    // Label
    const labelText = new Text({
      text: label,
      style: {
        fontFamily: 'monospace',
        fontSize: 11,
        fill: accentColor,
        fontWeight: 'bold',
      },
    })
    labelText.anchor.set(0.5, 0)
    labelText.x = x + w / 2
    labelText.y = y + 16
    this.container.addChild(labelText)

    // Score number
    const scoreText = new Text({
      text: String(score),
      style: {
        fontFamily: 'monospace',
        fontSize: 40,
        fill: 0xffffff,
        fontWeight: 'bold',
      },
    })
    scoreText.anchor.set(0.5)
    scoreText.x = x + w / 2
    scoreText.y = y + h / 2 + 10
    this.container.addChild(scoreText)

    // Winner crown
    if (isWinner) {
      const crown = new Text({
        text: 'W',
        style: {
          fontFamily: 'monospace',
          fontSize: 12,
          fill: 0xffcc00,
          fontWeight: 'bold',
        },
      })
      crown.anchor.set(0.5)
      crown.x = x + w / 2
      crown.y = y + h - 14
      this.container.addChild(crown)
    }
  }

  private backToTitle() {
    // Always clean up network connection
    if (this.fightData?.network) {
      this.fightData.network.cleanup()
    }
    this.manager.switchTo('title')
  }

  update(dtMs: number) {
    this.elapsed += dtMs
    const pulse = 0.5 + 0.5 * Math.sin(this.elapsed / 400)
    this.promptText.alpha = 0.4 + pulse * 0.6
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
