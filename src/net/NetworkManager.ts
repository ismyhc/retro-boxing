import { Network } from '@poki/netlib'
import type { PlayerInput } from '../types'

const GAME_ID = 'f47ac10b-58cc-4372-a567-0e02b2c3d479'
const RELIABLE = 'reliable'
const UNRELIABLE = 'unreliable'

export type NetEvent =
  | { type: 'connected'; isHost: boolean }
  | { type: 'disconnected' }
  | { type: 'input'; frame: number; input: PlayerInput }
  | { type: 'gameover'; status: string; winner: number | null; scores: [number, number] }
  | { type: 'error'; message: string }

// Singleton signaling connection — lives for the app lifetime
let network: Network | null = null
let networkReady: Promise<void> | null = null

function ensureNetwork(): Network {
  if (!network) {
    network = new Network(GAME_ID)
    networkReady = new Promise<void>((resolve) => {
      network!.on('ready', () => resolve())
    })
    network.on('rtcerror', () => {})
    network.on('signalingerror', () => {})
  }
  return network
}

export class NetworkManager {
  private net: Network
  private listeners: ((event: NetEvent) => void)[] = []
  private _remotePeerId: string | null = null
  private _isHost = false
  private _connected = false
  private _connecting = false
  private _lobbyCode: string | null = null
  private pollTimer: ReturnType<typeof setInterval> | null = null
  private sessionId = 0 // incremented on each startMatchmaking to ignore stale callbacks

  get isHost() { return this._isHost }
  get connected() { return this._connected }
  get connecting() { return this._connecting }

  constructor() {
    this.net = ensureNetwork()
  }

  on(listener: (event: NetEvent) => void) {
    this.listeners.push(listener)
  }

  clearListeners() {
    this.listeners = []
  }

  private emit(event: NetEvent) {
    for (const l of this.listeners) l(event)
  }

  async startMatchmaking(): Promise<void> {
    await networkReady

    // Bump session so any old handlers from previous games are ignored
    this.sessionId++
    const mySession = this.sessionId

    // Reset state
    this.stopPolling()
    this._remotePeerId = null
    this._connected = false
    this._connecting = false
    this._lobbyCode = null

    // Leave any old lobby (only if we're actually in one)
    if (this.net.currentLobby !== undefined) {
      try { await this.net.leave() } catch {}
    }

    const isMySession = () => this.sessionId === mySession

    // Register handlers — they check sessionId to ignore stale events
    this.net.on('connecting', (_peer: any) => {
      if (!isMySession()) return
      this._connecting = true
      this.stopPolling()
    })

    this.net.on('connected', (peer: any) => {
      if (!isMySession()) return
      if (this._connected) return
      this._remotePeerId = peer.id
      this._connected = true
      this._connecting = false
      this._isHost = this.net.id < peer.id
      this.stopPolling()
      this.emit({ type: 'connected', isHost: this._isHost })
    })

    this.net.on('disconnected', (peer: any) => {
      if (!isMySession()) return
      if (peer.id === this._remotePeerId) {
        this._remotePeerId = null
        this._connected = false
        this.emit({ type: 'disconnected' })
      }
    })

    this.net.on('message', (_peer: any, _channel: string, data: any) => {
      if (!isMySession()) return
      try {
        const str = typeof data === 'string' ? data : new TextDecoder().decode(data)
        const msg = JSON.parse(str)
        if (msg.t === 'input') {
          this.emit({
            type: 'input',
            frame: msg.f,
            input: {
              up: !!(msg.i & 1), down: !!(msg.i & 2),
              left: !!(msg.i & 4), right: !!(msg.i & 8),
              punch: !!(msg.i & 16),
            },
          })
          if (msg.go) {
            this.emit({
              type: 'gameover',
              status: msg.go.st, winner: msg.go.w, scores: msg.go.sc,
            })
          }
        } else if (msg.t === 'gameover') {
          this.emit({
            type: 'gameover',
            status: msg.st, winner: msg.w, scores: msg.sc,
          })
        }
      } catch {}
    })

    // Create lobby
    try {
      const code = await this.net.create({ maxPlayers: 2, public: true })
      this._lobbyCode = code

      // Poll for opponents
      this.pollTimer = setInterval(async () => {
        if (!isMySession() || this._connected || this._connecting) {
          this.stopPolling()
          return
        }
        try {
          const lobbies = await this.net.list()
          const other = lobbies.find(
            l => l.code !== this._lobbyCode && l.playerCount === 1
          )
          if (other && !this._connected && !this._connecting && isMySession()) {
            // Lower code joins higher code to avoid both joining each other
            if (this._lobbyCode! < other.code) {
              this.stopPolling()
              try { await this.net.leave() } catch {}
              if (!isMySession()) return
              await this.net.join(other.code)
              this._lobbyCode = other.code
            }
          }
        } catch {}
      }, 1000)
    } catch (e) {
      this.emit({ type: 'error', message: String(e) })
    }
  }

  private stopPolling() {
    if (this.pollTimer) {
      clearInterval(this.pollTimer)
      this.pollTimer = null
    }
  }

  sendInput(frame: number, input: PlayerInput, gameOver?: { status: string; winner: number | null; scores: [number, number] }) {
    if (!this._connected) return
    const packed = (input.up ? 1 : 0) | (input.down ? 2 : 0) | (input.left ? 4 : 0) | (input.right ? 8 : 0) | (input.punch ? 16 : 0)
    const msg: any = { t: 'input', f: frame, i: packed }
    if (gameOver) msg.go = { st: gameOver.status, w: gameOver.winner, sc: gameOver.scores }
    try { this.net.broadcast(UNRELIABLE, JSON.stringify(msg)) } catch {}
  }

  sendGameOver(status: string, winner: number | null, scores: [number, number]) {
    if (!this._connected) return
    try { this.net.broadcast(RELIABLE, JSON.stringify({ t: 'gameover', st: status, w: winner, sc: scores })) } catch {}
  }

  cleanup() {
    this.sessionId++ // invalidate all handlers
    this.stopPolling()
    this.clearListeners()
    this._remotePeerId = null
    this._connected = false
    this._connecting = false
    this._isHost = false
    this._lobbyCode = null
    // Leave lobby but keep signaling connection alive for next game
    if (this.net.currentLobby !== undefined) {
      try { this.net.leave() } catch {}
    }
  }
}
