import { Container } from 'pixi.js'
import type { Scene, SceneManager } from './SceneManager'
import type { GameState, PlayerInput } from '../types'
import { createInitialGameState } from '../game/GameState'
import { updatePhysics } from '../game/PhysicsSystem'
import { updatePunch } from '../game/PunchSystem'
import { updateTimer } from '../game/TimerSystem'
import { InputManager } from '../game/InputManager'
import { RingRenderer } from '../render/RingRenderer'
import { BoxerRenderer } from '../render/BoxerRenderer'
import { HUDRenderer } from '../render/HUDRenderer'
import { EffectsRenderer } from '../render/EffectsRenderer'
import { FIXED_TIMESTEP } from '../constants'
import { CPUBoxer } from '../ai/CPUBoxer'
import { TouchControls } from '../render/TouchControls'
import type { NetworkManager } from '../net/NetworkManager'
import { sound } from '../audio/SoundManager'

interface FightData {
  mode: 'cpu' | 'online'
  network?: NetworkManager
  isHost?: boolean
}

export class FightScene implements Scene {
  container = new Container()
  private manager: SceneManager
  private state!: GameState
  private input!: InputManager

  private ring!: RingRenderer
  private boxerP1!: BoxerRenderer
  private boxerP2!: BoxerRenderer
  private hud!: HUDRenderer
  private effects!: EffectsRenderer
  private gameLayer!: Container
  private cpu!: CPUBoxer | null
  private touch!: TouchControls

  private mode: 'cpu' | 'online' = 'cpu'
  private network: NetworkManager | null = null
  private isHost = true
  private localPlayerIdx: 0 | 1 = 0
  private remoteInputBuffer: Map<number, PlayerInput> = new Map()
  private lastRemoteInput: PlayerInput = { up: false, down: false, left: false, right: false, punch: false }

  private accumulator = 0
  private gameOverMs = -1 // -1 = not over
  private gameOverData: { status: string; winner: number | null; scores: [number, number] } | null = null

  constructor(manager: SceneManager) {
    this.manager = manager
  }

  enter(data?: FightData) {
    this.mode = data?.mode ?? 'cpu'
    this.network = data?.network ?? null
    this.isHost = data?.isHost ?? true
    this.localPlayerIdx = this.isHost ? 0 : 1
    this.remoteInputBuffer = new Map()
    this.lastRemoteInput = { up: false, down: false, left: false, right: false, punch: false }
    this.accumulator = 0
    this.gameOverMs = -1
    this.gameOverData = null

    this.state = createInitialGameState()
    this.input = new InputManager()
    this.cpu = this.mode === 'cpu' ? new CPUBoxer() : null
    this.touch = new TouchControls()
    this.input.setTouchSource(() => this.touch.getState())

    if (this.network) {
      this.network.on((event) => {
        if (event.type === 'input') {
          this.remoteInputBuffer.set(event.frame, event.input)
        } else if (event.type === 'gameover' && this.gameOverMs < 0) {
          // Other player says game is over — accept their result
          this.state.status = event.status as any
          this.state.winner = event.winner as any
          this.state.boxers[0].score = event.scores[0]
          this.state.boxers[1].score = event.scores[1]
          this.gameOverData = { status: event.status, winner: event.winner, scores: event.scores }
          this.gameOverMs = 0
          sound.stopCrowd()
          sound.stopMusic()
          this.playEndGameSound(event.winner)
        }
      })
    }

    this.ring = new RingRenderer()
    this.boxerP1 = new BoxerRenderer(0xd4a574, 0x2255bb, 0x1144aa, 0xcc3333, 0xff5555)
    this.boxerP2 = new BoxerRenderer(0x8b6040, 0xcc2222, 0xaa1111, 0x2266dd, 0x4488ff)
    this.hud = new HUDRenderer(
      this.mode === 'online' ? 'OPPONENT' : 'CPU',
      this.localPlayerIdx,
    )
    this.effects = new EffectsRenderer()

    this.gameLayer = new Container()
    this.gameLayer.addChild(this.ring.container)
    this.gameLayer.addChild(this.boxerP1.container)
    this.gameLayer.addChild(this.boxerP2.container)
    this.gameLayer.addChild(this.effects.container)

    this.container.addChild(this.gameLayer)
    this.container.addChild(this.hud.container)
    this.container.addChild(this.touch.container)
  }

  update(dtMs: number) {
    // Game over — keep sending the result to peer, count down, always render
    if (this.gameOverMs >= 0) {
      this.gameOverMs += dtMs

      // Keep broadcasting game-over on the input channel every frame
      // This is the same unreliable channel that works for gameplay inputs
      if (this.network && this.gameOverData) {
        this.network.sendInput(this.state.frame, this.lastRemoteInput, this.gameOverData)
      }

      if (this.gameOverMs > 2500) {
        const gd = this.gameOverData!
        this.manager.switchTo('result', {
          status: gd.status,
          winner: gd.winner,
          scores: gd.scores,
          mode: this.mode,
          network: this.network,
          localPlayerIdx: this.localPlayerIdx,
        })
        return
      }

      this.render()
      return
    }

    // Normal gameplay — always tick, never stall
    this.accumulator += dtMs
    while (this.accumulator >= FIXED_TIMESTEP) {
      this.accumulator -= FIXED_TIMESTEP
      this.tick()
    }

    // Check if game ended locally
    const s = this.state.status
    if ((s === 'ko' || s === 'decision' || s === 'tie') && this.gameOverMs < 0) {
      this.gameOverData = {
        status: s,
        winner: this.state.winner,
        scores: [this.state.boxers[0].score, this.state.boxers[1].score],
      }
      this.gameOverMs = 0
      sound.stopCrowd()
      sound.stopMusic()
      this.playEndGameSound(this.state.winner)
    }

    this.render()
  }

  private tick() {
    const state = this.state

    if (state.status === 'countdown') {
      // Play beep on each second tick (60fps)
      const prevSec = Math.ceil(state.countdownTimer / 60)
      state.countdownTimer--
      const newSec = Math.ceil(state.countdownTimer / 60)
      if (prevSec !== newSec && newSec >= 0) {
        if (newSec === 0) {
          sound.bellTriple() // ding-ding-ding!
          sound.startCrowd()
          sound.playMusic('match')
        } else {
          sound.countdownBeep(true)
        }
      }
      if (state.countdownTimer <= 0) {
        state.status = 'fighting'
      }
      return
    }

    if (state.status !== 'fighting') return

    const localInput = this.input.getP1Input()

    if (this.mode === 'online' && this.network) {
      this.network.sendInput(state.frame, localInput)
    }

    let remoteInput: PlayerInput
    if (this.mode === 'online') {
      const remote = this.remoteInputBuffer.get(state.frame)
      if (remote) {
        this.lastRemoteInput = remote
        this.remoteInputBuffer.delete(state.frame)
      }
      remoteInput = this.lastRemoteInput
      for (const key of this.remoteInputBuffer.keys()) {
        if (key < state.frame) this.remoteInputBuffer.delete(key)
      }
    } else {
      remoteInput = this.cpu!.update(state.boxers[1], state.boxers[0])
    }

    const p1Input = this.localPlayerIdx === 0 ? localInput : remoteInput
    const p2Input = this.localPlayerIdx === 1 ? localInput : remoteInput

    updatePhysics(state.boxers[0], p1Input, state.boxers[1])
    updatePhysics(state.boxers[1], p2Input, state.boxers[0])

    const event1 = updatePunch(state.boxers[0], p1Input, state.boxers[1], 0)
    const event2 = updatePunch(state.boxers[1], p2Input, state.boxers[0], 1)

    if (event1) {
      this.playPunchSound(event1.type)
      if (event1.type !== 'whiff') {
        this.effects.spawnHitEffect(state.boxers[1].x, state.boxers[1].y, event1)
      }
    }
    if (event2) {
      this.playPunchSound(event2.type)
      if (event2.type !== 'whiff') {
        this.effects.spawnHitEffect(state.boxers[0].x, state.boxers[0].y, event2)
      }
    }

    updateTimer(state)
    state.frame++
  }

  private playEndGameSound(winner: number | null) {
    if (winner === null) {
      sound.bell() // tie
    } else if (winner === this.localPlayerIdx) {
      sound.winFanfare()
    } else {
      sound.loseFanfare()
    }
  }

  private playPunchSound(type: 'long' | 'power' | 'blocked' | 'whiff') {
    if (type === 'power') {
      sound.punchPower()
      sound.crowdCheer()
    } else if (type === 'long') {
      sound.punchLong()
    } else if (type === 'blocked') {
      sound.punchBlock()
    } else {
      sound.punchWhiff()
    }
  }

  private render() {
    this.boxerP1.update(this.state.boxers[0])
    this.boxerP2.update(this.state.boxers[1])
    this.hud.update(this.state)

    const shake = this.effects.update()
    this.gameLayer.x = shake.shakeX
    this.gameLayer.y = shake.shakeY
  }

  exit() {
    sound.stopCrowd()
    this.input.destroy()
    this.container.removeChildren()
  }
}
