import { Container, Graphics } from 'pixi.js'
import { CANVAS_WIDTH, CANVAS_HEIGHT, RING_PADDING } from '../constants'

export class RingRenderer {
  container = new Container()

  constructor() {
    this.draw()
  }

  private draw() {
    const pad = RING_PADDING
    const ringL = pad
    const ringR = CANVAS_WIDTH - pad
    const ringT = pad
    const ringB = CANVAS_HEIGHT - pad
    const ringW = ringR - ringL
    const ringH = ringB - ringT

    // Arena darkness
    const floor = new Graphics()
    floor.rect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT)
    floor.fill(0x10101a)
    this.container.addChild(floor)

    // Outer apron shadow
    const apronShadow = new Graphics()
    apronShadow.rect(ringL - 14, ringT - 14, ringW + 28, ringH + 28)
    apronShadow.fill({ color: 0x000000, alpha: 0.4 })
    this.container.addChild(apronShadow)

    // Outer apron
    const apron = new Graphics()
    apron.rect(ringL - 10, ringT - 10, ringW + 20, ringH + 20)
    apron.fill(0x1a1a2e)
    this.container.addChild(apron)

    // Ring canvas mat
    const mat = new Graphics()
    mat.rect(ringL, ringT, ringW, ringH)
    mat.fill(0x2c4a6e)
    this.container.addChild(mat)

    // Canvas texture — subtle crosshatch
    const texture = new Graphics()
    const step = 12
    for (let x = ringL; x <= ringR; x += step) {
      texture.rect(x, ringT, 1, ringH)
      texture.fill({ color: 0x000000, alpha: 0.04 })
    }
    for (let y = ringT; y <= ringB; y += step) {
      texture.rect(ringL, y, ringW, 1)
      texture.fill({ color: 0x000000, alpha: 0.04 })
    }
    this.container.addChild(texture)

    // Center circle (subtle)
    const centerMark = new Graphics()
    const cx = CANVAS_WIDTH / 2
    const cy = CANVAS_HEIGHT / 2
    centerMark.circle(cx, cy, 36)
    centerMark.fill({ color: 0xffffff, alpha: 0.03 })
    centerMark.circle(cx, cy, 36)
    centerMark.stroke({ width: 1.5, color: 0xffffff, alpha: 0.08 })
    this.container.addChild(centerMark)

    // Corner pads
    const cornerSize = 16
    const cornerPads = new Graphics()

    // Red corners (top-left, bottom-right — fighter corners)
    const redCorners = [[ringL, ringT], [ringR - cornerSize, ringB - cornerSize]]
    for (const [cx, cy] of redCorners) {
      cornerPads.roundRect(cx, cy, cornerSize, cornerSize, 2)
      cornerPads.fill(0xaa1111)
      cornerPads.roundRect(cx + 2, cy + 2, cornerSize - 4, cornerSize - 4, 1)
      cornerPads.fill(0xdd2222)
    }

    // Neutral corners (top-right, bottom-left)
    const whiteCorners = [[ringR - cornerSize, ringT], [ringL, ringB - cornerSize]]
    for (const [cx, cy] of whiteCorners) {
      cornerPads.roundRect(cx, cy, cornerSize, cornerSize, 2)
      cornerPads.fill(0x555566)
      cornerPads.roundRect(cx + 2, cy + 2, cornerSize - 4, cornerSize - 4, 1)
      cornerPads.fill(0x778888)
    }
    this.container.addChild(cornerPads)

    // Ropes — 3 per side, each as its own Graphics to avoid path bleed
    const ropeConfigs = [
      { offset: -5, color: 0xdddddd, width: 2 },
      { offset: 0, color: 0xcc2222, width: 2.5 },
      { offset: 5, color: 0xdddddd, width: 2 },
    ]

    for (const cfg of ropeConfigs) {
      const rope = new Graphics()
      const o = cfg.offset
      const l = ringL + o
      const r = ringR - o
      const t = ringT + o
      const b = ringB - o

      // Shadow
      rope.rect(l + 1, t + 1, r - l, b - t)
      rope.stroke({ width: cfg.width + 1.5, color: 0x000000, alpha: 0.25 })

      // Rope
      rope.rect(l, t, r - l, b - t)
      rope.stroke({ width: cfg.width, color: cfg.color })

      this.container.addChild(rope)
    }

    // Corner posts — drawn on top
    const postSize = 9
    const allCorners = [
      [ringL - postSize / 2, ringT - postSize / 2],
      [ringR - postSize / 2, ringT - postSize / 2],
      [ringL - postSize / 2, ringB - postSize / 2],
      [ringR - postSize / 2, ringB - postSize / 2],
    ]

    for (const [px, py] of allCorners) {
      const post = new Graphics()
      // Shadow
      post.roundRect(px + 1, py + 1, postSize, postSize, 2)
      post.fill({ color: 0x000000, alpha: 0.5 })
      // Base
      post.roundRect(px, py, postSize, postSize, 2)
      post.fill(0x666677)
      // Highlight
      post.roundRect(px + 1, py + 1, postSize - 3, postSize - 3, 1)
      post.fill(0x9999aa)
      this.container.addChild(post)
    }
  }
}
