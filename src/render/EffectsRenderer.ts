import { Container, Graphics } from 'pixi.js'
import type { PunchEvent } from '../game/PunchSystem'

interface Particle {
  x: number
  y: number
  vx: number
  vy: number
  life: number
  maxLife: number
  color: number
  size: number
}

export class EffectsRenderer {
  container = new Container()
  private particles: Particle[] = []
  private shakeX = 0
  private shakeY = 0
  private shakeDuration = 0

  spawnHitEffect(x: number, y: number, event: PunchEvent) {
    // Convert from sub-pixels to screen pixels
    const sx = x / 100
    const sy = y / 100
    const count = event.type === 'power' ? 12 : event.type === 'long' ? 6 : 3

    const color = event.type === 'power' ? 0xffff00
      : event.type === 'long' ? 0xffffff
      : event.type === 'blocked' ? 0x888888
      : 0x666666

    for (let i = 0; i < count; i++) {
      const angle = Math.random() * Math.PI * 2
      const speed = 1 + Math.random() * 3
      this.particles.push({
        x: sx,
        y: sy,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        life: 15 + Math.random() * 10,
        maxLife: 25,
        color,
        size: event.type === 'power' ? 3 : 2,
      })
    }

    if (event.type === 'power') {
      this.shakeDuration = 8
    } else if (event.type === 'long') {
      this.shakeDuration = 4
    }
  }

  update(): { shakeX: number; shakeY: number } {
    // Update particles
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i]
      p.x += p.vx
      p.y += p.vy
      p.vx *= 0.9
      p.vy *= 0.9
      p.life--
      if (p.life <= 0) {
        this.particles.splice(i, 1)
      }
    }

    // Screen shake
    if (this.shakeDuration > 0) {
      this.shakeX = (Math.random() - 0.5) * this.shakeDuration
      this.shakeY = (Math.random() - 0.5) * this.shakeDuration
      this.shakeDuration--
    } else {
      this.shakeX = 0
      this.shakeY = 0
    }

    // Draw particles
    this.container.removeChildren()
    if (this.particles.length > 0) {
      const g = new Graphics()
      for (const p of this.particles) {
        const alpha = p.life / p.maxLife
        g.rect(p.x - p.size / 2, p.y - p.size / 2, p.size, p.size)
        g.fill({ color: p.color, alpha })
      }
      this.container.addChild(g)
    }

    return { shakeX: this.shakeX, shakeY: this.shakeY }
  }
}
