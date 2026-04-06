import { Application, Container } from 'pixi.js'
import type { SceneName } from '../types'
import { TitleScene } from './TitleScene'
import { FightScene } from './FightScene'
import { ResultScene } from './ResultScene'
import { LobbyScene } from './LobbyScene'

export interface Scene {
  container: Container
  enter(data?: any): void
  update(dtMs: number): void
  exit(): void
}

export class SceneManager {
  private app: Application
  private current: Scene | null = null
  private scenes: Map<SceneName, Scene> = new Map()

  constructor(app: Application) {
    this.app = app
    this.scenes.set('title', new TitleScene(this))
    this.scenes.set('lobby', new LobbyScene(this))
    this.scenes.set('fight', new FightScene(this))
    this.scenes.set('result', new ResultScene(this))
  }

  switchTo(name: SceneName, data?: any) {
    if (this.current) {
      this.current.exit()
      this.app.stage.removeChild(this.current.container)
    }
    const scene = this.scenes.get(name)!
    this.current = scene
    this.app.stage.addChild(scene.container)
    scene.enter(data)
  }

  update(dtMs: number) {
    this.current?.update(dtMs)
  }
}
