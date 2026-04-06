import { Application } from 'pixi.js'
import { CANVAS_WIDTH, CANVAS_HEIGHT } from './constants'
import { SceneManager } from './scenes/SceneManager'

async function boot() {
  const app = new Application()
  await app.init({
    width: CANVAS_WIDTH,
    height: CANVAS_HEIGHT,
    backgroundColor: 0x111111,
    antialias: false,
    roundPixels: true,
    resolution: 2,
    autoDensity: true,
  })

  document.body.appendChild(app.canvas)

  // Scale canvas to fit window while maintaining aspect ratio
  function resize() {
    const scale = Math.min(
      window.innerWidth / CANVAS_WIDTH,
      window.innerHeight / CANVAS_HEIGHT
    )
    app.canvas.style.width = `${CANVAS_WIDTH * scale}px`
    app.canvas.style.height = `${CANVAS_HEIGHT * scale}px`
  }
  window.addEventListener('resize', resize)
  resize()

  const sceneManager = new SceneManager(app)
  sceneManager.switchTo('title')

  app.ticker.add(() => {
    sceneManager.update(app.ticker.deltaMS)
  })
}

boot()
