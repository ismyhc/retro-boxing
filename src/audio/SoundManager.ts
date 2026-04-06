/**
 * SoundManager — REAL chiptune SFX.
 * Generates raw waveforms in audio buffers (no oscillator smoothing).
 * Aggressive volumes, instant attacks, layered detuned squares.
 */

export class SoundManager {
  private ctx: AudioContext | null = null
  private masterGain: GainNode | null = null
  private muted = false
  private initialized = false

  init() {
    if (this.initialized) return
    try {
      const AC = (window.AudioContext || (window as any).webkitAudioContext)
      this.ctx = new AC()
      this.masterGain = this.ctx.createGain()
      this.masterGain.gain.value = 1.0
      this.masterGain.connect(this.ctx.destination)
      this.initialized = true
    } catch (e) {
      console.warn('Audio init failed:', e)
    }
  }

  resume() {
    if (this.ctx && this.ctx.state === 'suspended') this.ctx.resume()
  }

  setMuted(muted: boolean) {
    this.muted = muted
    if (this.masterGain) this.masterGain.gain.value = muted ? 0 : 1.0
  }

  isMuted() { return this.muted }
  toggleMute() { this.setMuted(!this.muted) }

  // ============ PUNCH SOUNDS ============

  /** Long punch — sharp NES square dive + crack */
  punchLong() {
    if (!this.ready()) return
    const buf = this.makePunchBuffer({
      sweepStart: 700,
      sweepEnd: 90,
      duration: 0.13,
      noiseAmt: 0.7,
      squareAmt: 0.9,
      duty: 0.5,
    })
    this.playBuffer(buf, 0.95)
  }

  /** Power punch — bigger, deeper, dramatic */
  punchPower() {
    if (!this.ready()) return
    const buf = this.makePunchBuffer({
      sweepStart: 900,
      sweepEnd: 50,
      duration: 0.22,
      noiseAmt: 1.0,
      squareAmt: 1.0,
      duty: 0.25, // narrow pulse for "bite"
    })
    this.playBuffer(buf, 1.0)

    // Triangle subbass thump layer
    const tri = this.makeTriBuffer(150, 35, 0.25, 1.0)
    this.playBuffer(tri, 0.9)
  }

  /** Block — bright clink */
  punchBlock() {
    if (!this.ready()) return
    const buf = this.makePunchBuffer({
      sweepStart: 2400,
      sweepEnd: 1100,
      duration: 0.07,
      noiseAmt: 0.3,
      squareAmt: 0.8,
      duty: 0.5,
    })
    this.playBuffer(buf, 0.7)
  }

  /** Whiff — air swoosh */
  punchWhiff() {
    if (!this.ready()) return
    const ctx = this.ctx!
    const sr = ctx.sampleRate
    const duration = 0.13
    const len = Math.floor(sr * duration)
    const buffer = ctx.createBuffer(1, len, sr)
    const data = buffer.getChannelData(0)
    for (let i = 0; i < len; i++) {
      const t = i / sr
      const env = Math.exp(-t * 18)
      data[i] = (Math.random() * 2 - 1) * env * 0.6
    }
    const source = ctx.createBufferSource()
    source.buffer = buffer
    const filter = ctx.createBiquadFilter()
    filter.type = 'bandpass'
    filter.frequency.setValueAtTime(3000, ctx.currentTime)
    filter.frequency.exponentialRampToValueAtTime(700, ctx.currentTime + duration)
    filter.Q.value = 4
    source.connect(filter)
    filter.connect(this.masterGain!)
    source.start()
  }

  // ============ BELLS ============

  /** Single high bright bell */
  bell() {
    if (!this.ready()) return
    this.ringBell(0)
  }

  /** Triple bell DING DING DING */
  bellTriple() {
    if (!this.ready()) return
    this.ringBell(0)
    this.ringBell(0.3)
    this.ringBell(0.6)
  }

  private ringBell(delay: number) {
    const ctx = this.ctx!
    const sr = ctx.sampleRate
    const duration = 1.2
    const len = Math.floor(sr * duration)
    const buffer = ctx.createBuffer(1, len, sr)
    const data = buffer.getChannelData(0)

    // Real bell = inharmonic partials. Ring modulator + multiple frequencies.
    const partials = [
      { f: 1760, a: 0.6, decay: 4 },   // fundamental A6
      { f: 2640, a: 0.4, decay: 5 },   // perfect 5th up
      { f: 3520, a: 0.3, decay: 6 },   // octave up
      { f: 4400, a: 0.2, decay: 7 },
      { f: 880, a: 0.3, decay: 3 },    // sub harmonic
    ]

    for (let i = 0; i < len; i++) {
      const t = i / sr
      let s = 0
      for (const p of partials) {
        // Square wave (sign of sine) for bright NES timbre
        const phase = 2 * Math.PI * p.f * t
        const sq = Math.sin(phase) > 0 ? 1 : -1
        s += sq * p.a * Math.exp(-t * p.decay)
      }
      // Vibrato modulation for shimmer
      s *= 1 + 0.1 * Math.sin(2 * Math.PI * 8 * t)
      data[i] = s * 0.3
    }

    const source = ctx.createBufferSource()
    source.buffer = buffer
    const g = ctx.createGain()
    g.gain.value = 0.9
    source.connect(g)
    g.connect(this.masterGain!)
    source.start(ctx.currentTime + delay)
  }

  // ============ END GAME JINGLES ============

  /** Victory fanfare — ascending happy arpeggio */
  winFanfare() {
    if (!this.ready()) return
    // Ascending major arpeggio: C E G C E G — triumphant
    const notes = [
      { f: 523, d: 0.12 },   // C5
      { f: 659, d: 0.12 },   // E5
      { f: 784, d: 0.12 },   // G5
      { f: 1047, d: 0.12 },  // C6
      { f: 784, d: 0.08 },   // G5
      { f: 1047, d: 0.35 },  // C6 long
    ]
    let offset = 0
    for (const n of notes) {
      const buf = this.makeSquareSweep(n.f, n.f, n.d, 0.5, 0.8)
      this.playBuffer(buf, 0.75, offset)
      offset += n.d * 0.85
    }

    // Bright bell flourish at the end
    setTimeout(() => this.bell(), 700)
  }

  /** Defeat jingle — descending sad arpeggio */
  loseFanfare() {
    if (!this.ready()) return
    // Descending minor: high-to-low sad
    const notes = [
      { f: 880, d: 0.15 },   // A5
      { f: 740, d: 0.15 },   // F#5
      { f: 622, d: 0.15 },   // D#5
      { f: 523, d: 0.15 },   // C5
      { f: 440, d: 0.15 },   // A4
      { f: 330, d: 0.4 },    // E4 long
    ]
    let offset = 0
    for (const n of notes) {
      const buf = this.makeSquareSweep(n.f, n.f, n.d, 0.5, 0.8)
      this.playBuffer(buf, 0.7, offset)
      offset += n.d * 0.85
    }

    // Sad triangle bass underneath
    const ctx = this.ctx!
    const boom = this.makeTriBuffer(110, 55, 1.2, 1.0)
    this.playBuffer(boom, 0.6, 0.5)

    // Final low thud
    const crash = this.makeNoiseBurst(0.5, 'lowpass', 600, 1.0)
    this.playBuffer(crash, 0.4, 1.1)
  }

  // ============ COUNTDOWN ============

  countdownBeep(_low = false) {
    if (!this.ready()) return
    const buf = this.makeSquareSweep(880, 880, 0.14, 0.5, 0.8)
    this.playBuffer(buf, 0.7)
  }

  // ============ MENU ============

  menuSelect() {
    if (!this.ready()) return
    const a = this.makeSquareSweep(660, 660, 0.05, 0.5, 0.7)
    const b = this.makeSquareSweep(988, 988, 0.07, 0.5, 0.7)
    this.playBuffer(a, 0.6)
    this.playBuffer(b, 0.6, 0.06)
  }

  menuNav() {
    if (!this.ready()) return
    const buf = this.makeSquareSweep(550, 550, 0.04, 0.5, 0.6)
    this.playBuffer(buf, 0.5)
  }

  // ============ ROARING CROWD ============

  private crowdNodes: AudioBufferSourceNode[] = []
  private crowdGain: GainNode | null = null
  private crowdLfo: OscillatorNode | null = null

  startCrowd() {
    if (!this.ready()) return
    if (this.crowdNodes.length > 0) return
    const ctx = this.ctx!

    // Generate 6 seconds of dense roaring crowd noise
    const sr = ctx.sampleRate
    const duration = 6
    const len = Math.floor(sr * duration)
    const buffer = ctx.createBuffer(1, len, sr)
    const data = buffer.getChannelData(0)

    // Dense layered noise — multiple noise sources at different rates
    let pink1 = 0, pink2 = 0, pink3 = 0
    for (let i = 0; i < len; i++) {
      const w = Math.random() * 2 - 1
      pink1 = 0.99 * pink1 + 0.05 * w
      pink2 = 0.96 * pink2 + 0.1 * (Math.random() * 2 - 1)
      pink3 = 0.85 * pink3 + 0.3 * (Math.random() * 2 - 1)
      // Combine for thick rumbling roar
      data[i] = (pink1 * 4 + pink2 * 2 + pink3 * 0.6) * 0.5
    }

    const source = ctx.createBufferSource()
    source.buffer = buffer
    source.loop = true

    // Bandpass to make it sound like a crowd (not just noise)
    const lowpass = ctx.createBiquadFilter()
    lowpass.type = 'lowpass'
    lowpass.frequency.value = 1500
    lowpass.Q.value = 0.5

    const highpass = ctx.createBiquadFilter()
    highpass.type = 'highpass'
    highpass.frequency.value = 200
    highpass.Q.value = 0.5

    const gain = ctx.createGain()
    gain.gain.value = 0.45 // ROARING

    // LFO modulation for "rolling" feel
    const lfo = ctx.createOscillator()
    lfo.frequency.value = 0.7
    const lfoGain = ctx.createGain()
    lfoGain.gain.value = 0.15
    lfo.connect(lfoGain)
    lfoGain.connect(gain.gain)

    source.connect(highpass)
    highpass.connect(lowpass)
    lowpass.connect(gain)
    gain.connect(this.masterGain!)

    source.start()
    lfo.start()

    this.crowdNodes.push(source)
    this.crowdGain = gain
    this.crowdLfo = lfo
  }

  stopCrowd() {
    if (this.crowdNodes.length > 0) {
      try {
        const t = this.ctx!.currentTime
        this.crowdGain!.gain.exponentialRampToValueAtTime(0.001, t + 0.4)
        for (const n of this.crowdNodes) n.stop(t + 0.5)
        this.crowdLfo?.stop(t + 0.5)
      } catch {}
      this.crowdNodes = []
      this.crowdGain = null
      this.crowdLfo = null
    }
  }

  /** Crowd cheer — surge of louder roar */
  crowdCheer() {
    if (!this.ready()) return
    if (this.crowdGain) {
      const ctx = this.ctx!
      const t = ctx.currentTime
      this.crowdGain.gain.cancelScheduledValues(t)
      this.crowdGain.gain.setValueAtTime(this.crowdGain.gain.value, t)
      this.crowdGain.gain.linearRampToValueAtTime(0.85, t + 0.1)
      this.crowdGain.gain.exponentialRampToValueAtTime(0.45, t + 0.8)
    }
  }

  // ============ HELPERS - MANUAL WAVEFORM GENERATION ============

  private ready(): boolean {
    return this.initialized && !this.muted && this.ctx !== null
  }

  /**
   * Generate a punch sound buffer: square sweep + noise crack mixed.
   */
  private makePunchBuffer(opts: {
    sweepStart: number
    sweepEnd: number
    duration: number
    noiseAmt: number
    squareAmt: number
    duty: number
  }): AudioBuffer {
    const ctx = this.ctx!
    const sr = ctx.sampleRate
    const len = Math.floor(sr * opts.duration)
    const buffer = ctx.createBuffer(1, len, sr)
    const data = buffer.getChannelData(0)

    let phase = 0
    for (let i = 0; i < len; i++) {
      const t = i / sr
      const progress = t / opts.duration

      // Exponential pitch sweep
      const freq = opts.sweepStart * Math.pow(opts.sweepEnd / opts.sweepStart, progress)
      phase += freq / sr
      if (phase >= 1) phase -= 1

      // Pulse wave with duty cycle (NES pulse channel)
      const square = phase < opts.duty ? 1 : -1

      // Noise component
      const noise = Math.random() * 2 - 1

      // Punchy decay envelope (fast attack, fast decay)
      const env = Math.exp(-progress * 5)

      data[i] = (square * opts.squareAmt + noise * opts.noiseAmt) * env * 0.5
    }

    return buffer
  }

  /** Pure square wave with sweep */
  private makeSquareSweep(fStart: number, fEnd: number, duration: number, duty: number, amp: number): AudioBuffer {
    const ctx = this.ctx!
    const sr = ctx.sampleRate
    const len = Math.floor(sr * duration)
    const buffer = ctx.createBuffer(1, len, sr)
    const data = buffer.getChannelData(0)

    let phase = 0
    for (let i = 0; i < len; i++) {
      const progress = i / len
      const freq = fStart * Math.pow(Math.max(fEnd, 0.01) / fStart, progress)
      phase += freq / sr
      if (phase >= 1) phase -= 1
      const square = phase < duty ? 1 : -1

      // Sustain then quick decay
      let env = 1
      if (progress > 0.6) env = Math.exp(-(progress - 0.6) * 12)
      data[i] = square * env * amp
    }
    return buffer
  }

  /** Triangle wave (NES bass) */
  private makeTriBuffer(fStart: number, fEnd: number, duration: number, amp: number): AudioBuffer {
    const ctx = this.ctx!
    const sr = ctx.sampleRate
    const len = Math.floor(sr * duration)
    const buffer = ctx.createBuffer(1, len, sr)
    const data = buffer.getChannelData(0)

    let phase = 0
    for (let i = 0; i < len; i++) {
      const progress = i / len
      const freq = fStart * Math.pow(Math.max(fEnd, 0.01) / fStart, progress)
      phase += freq / sr
      if (phase >= 1) phase -= 1
      // Triangle: 4|x - 0.5| - 1
      const tri = 4 * Math.abs(phase - 0.5) - 1
      const env = Math.exp(-progress * 4)
      data[i] = tri * env * amp
    }
    return buffer
  }

  /** Filtered noise burst */
  private makeNoiseBurst(duration: number, _filterType: BiquadFilterType, _filterFreq: number, amp: number): AudioBuffer {
    const ctx = this.ctx!
    const sr = ctx.sampleRate
    const len = Math.floor(sr * duration)
    const buffer = ctx.createBuffer(1, len, sr)
    const data = buffer.getChannelData(0)
    for (let i = 0; i < len; i++) {
      const progress = i / len
      const env = Math.exp(-progress * 3)
      data[i] = (Math.random() * 2 - 1) * env * amp
    }
    return buffer
  }

  private playBuffer(buffer: AudioBuffer, gain: number, delay: number = 0) {
    const ctx = this.ctx!
    const source = ctx.createBufferSource()
    source.buffer = buffer
    const g = ctx.createGain()
    g.gain.value = gain
    source.connect(g)
    g.connect(this.masterGain!)
    source.start(ctx.currentTime + delay)
  }

  // ============ MUSIC ============

  private musicSource: AudioBufferSourceNode | null = null
  private musicGain: GainNode | null = null
  private currentMusic: 'title' | 'match' | 'gameover' | null = null

  playMusic(name: 'title' | 'match' | 'gameover') {
    if (!this.ready()) return
    if (this.currentMusic === name) return
    this.stopMusic()

    let buffer: AudioBuffer
    let loop = true
    if (name === 'title') {
      buffer = this.makeTitleSong()
    } else if (name === 'match') {
      buffer = this.makeMatchSong()
    } else {
      buffer = this.makeGameOverSong()
      loop = false
    }

    const ctx = this.ctx!
    const source = ctx.createBufferSource()
    source.buffer = buffer
    source.loop = loop

    const gain = ctx.createGain()
    gain.gain.value = 0.35

    source.connect(gain)
    gain.connect(this.masterGain!)
    source.start()

    this.musicSource = source
    this.musicGain = gain
    this.currentMusic = name
  }

  stopMusic() {
    if (this.musicSource) {
      try {
        const t = this.ctx!.currentTime
        this.musicGain!.gain.exponentialRampToValueAtTime(0.001, t + 0.2)
        this.musicSource.stop(t + 0.3)
      } catch {}
      this.musicSource = null
      this.musicGain = null
      this.currentMusic = null
    }
  }

  // Note frequencies
  private static NOTES: Record<string, number> = {
    'C3': 130.81, 'D3': 146.83, 'E3': 164.81, 'F3': 174.61, 'G3': 196.00, 'A3': 220.00, 'B3': 246.94,
    'C4': 261.63, 'D4': 293.66, 'E4': 329.63, 'F4': 349.23, 'G4': 392.00, 'A4': 440.00, 'B4': 493.88,
    'C5': 523.25, 'D5': 587.33, 'E5': 659.25, 'F5': 698.46, 'G5': 783.99, 'A5': 880.00, 'B5': 987.77,
    'C6': 1046.50,
    'F#4': 369.99, 'G#4': 415.30, 'A#4': 466.16, 'C#5': 554.37, 'D#5': 622.25, 'F#5': 739.99, 'G#5': 830.61,
    'rest': 0,
  }

  /** Title screen — upbeat 8-bit boxing theme in A minor */
  private makeTitleSong(): AudioBuffer {
    // Simple 8-bar loop, 120 BPM
    const bpm = 130
    const beatSec = 60 / bpm
    const sixteenth = beatSec / 4

    // Melody (sixteenth notes)
    const melody = [
      'A4','A4','C5','E5','A5','rest','E5','C5',
      'D5','D5','F5','A5','C6','rest','A5','F5',
      'E5','E5','G5','B5','C6','rest','B5','G5',
      'A5','rest','rest','rest','rest','rest','rest','rest',
    ]
    // Bass line (eighth notes — every 2 sixteenths)
    const bass = [
      'A3','A3','A3','A3','A3','A3','A3','A3',
      'D4','D4','D4','D4','D4','D4','D4','D4',
      'E3','E3','E3','E3','E3','E3','E3','E3',
      'A3','A3','A3','A3','E3','E3','E3','E3',
    ]

    return this.renderSong(melody, bass, sixteenth, 0.25, 0.5, true)
  }

  /** Match — driving energetic theme */
  private makeMatchSong(): AudioBuffer {
    const bpm = 150
    const beatSec = 60 / bpm
    const sixteenth = beatSec / 4

    // Aggressive minor melody
    const melody = [
      'E5','rest','E5','rest','G5','rest','E5','D5',
      'E5','rest','A5','rest','G5','E5','D5','E5',
      'E5','rest','E5','rest','G5','rest','E5','C5',
      'D5','rest','C5','rest','B4','A4','B4','C5',
    ]
    // Driving bass
    const bass = [
      'A3','A3','A3','A3','A3','A3','E3','E3',
      'A3','A3','A3','A3','E3','E3','A3','A3',
      'A3','A3','A3','A3','C4','C4','G3','G3',
      'F3','F3','C4','C4','E3','E3','A3','A3',
    ]

    return this.renderSong(melody, bass, sixteenth, 0.3, 0.55, true)
  }

  /** Game over — short dramatic piece, plays once */
  private makeGameOverSong(): AudioBuffer {
    const bpm = 90
    const beatSec = 60 / bpm
    const eighth = beatSec / 2

    // Dramatic descending phrase
    const melody = [
      'A5','G5','F5','E5','D5','C5','B4','A4',
      'rest','rest','rest','rest','rest','rest','rest','rest',
    ]
    const bass = [
      'A3','A3','D3','D3','E3','E3','A3','A3',
      'rest','rest','rest','rest','rest','rest','rest','rest',
    ]

    return this.renderSong(melody, bass, eighth, 0.3, 0.55, false)
  }

  /**
   * Render a song into an AudioBuffer.
   * Each track step gets duty cycle pulse waves + triangle bass.
   */
  private renderSong(
    melody: string[],
    bass: string[],
    stepSec: number,
    melodyAmp: number,
    bassAmp: number,
    addDrums: boolean,
  ): AudioBuffer {
    const ctx = this.ctx!
    const sr = ctx.sampleRate
    // melody step is sixteenth, bass step is also sixteenth length
    const melodySteps = melody.length
    const totalSec = melodySteps * stepSec
    const len = Math.floor(sr * totalSec)
    const buffer = ctx.createBuffer(1, len, sr)
    const data = buffer.getChannelData(0)

    // Render melody (square wave, 25% duty)
    let phase = 0
    for (let i = 0; i < len; i++) {
      const t = i / sr
      const stepIdx = Math.floor(t / stepSec)
      const inStepT = t - stepIdx * stepSec
      const note = melody[stepIdx % melody.length]
      const freq = SoundManager.NOTES[note] || 0
      if (freq > 0) {
        phase += freq / sr
        if (phase >= 1) phase -= 1
        const square = phase < 0.25 ? 1 : -1
        // Note envelope: quick attack, hold, quick decay
        const env = inStepT < stepSec * 0.85
          ? 1
          : Math.max(0, 1 - (inStepT - stepSec * 0.85) / (stepSec * 0.15))
        data[i] += square * melodyAmp * env
      } else {
        phase = 0
      }
    }

    // Render bass (triangle)
    let phaseBass = 0
    for (let i = 0; i < len; i++) {
      const t = i / sr
      const stepIdx = Math.floor(t / stepSec)
      const inStepT = t - stepIdx * stepSec
      const note = bass[stepIdx % bass.length]
      const freq = SoundManager.NOTES[note] || 0
      if (freq > 0) {
        phaseBass += freq / sr
        if (phaseBass >= 1) phaseBass -= 1
        const tri = 4 * Math.abs(phaseBass - 0.5) - 1
        const env = inStepT < stepSec * 0.9 ? 1 : Math.max(0, 1 - (inStepT - stepSec * 0.9) / (stepSec * 0.1))
        data[i] += tri * bassAmp * env
      } else {
        phaseBass = 0
      }
    }

    // Render drums (noise hits on every step for kick/snare pattern)
    if (addDrums) {
      for (let step = 0; step < melodySteps; step++) {
        const isKick = step % 4 === 0
        const isSnare = step % 8 === 4
        if (isKick || isSnare) {
          const startSample = Math.floor(step * stepSec * sr)
          const noiseDur = isKick ? 0.05 : 0.04
          const noiseLen = Math.floor(sr * noiseDur)
          for (let j = 0; j < noiseLen && startSample + j < len; j++) {
            const env = Math.exp(-j / noiseLen * 5)
            const noise = (Math.random() * 2 - 1) * env * (isKick ? 0.4 : 0.25)
            // Kick: low filter approximation = sine
            if (isKick) {
              const sineFreq = 80 - j / noiseLen * 40
              const sine = Math.sin(2 * Math.PI * sineFreq * j / sr)
              data[startSample + j] += (sine * 0.5 + noise * 0.3) * env
            } else {
              data[startSample + j] += noise
            }
          }
        }
      }
    }

    // Normalize / soft clip
    for (let i = 0; i < len; i++) {
      data[i] = Math.tanh(data[i] * 0.7) * 0.7
    }

    return buffer
  }
}

export const sound = new SoundManager()
