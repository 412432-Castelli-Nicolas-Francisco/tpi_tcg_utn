import {
  AnimationAction,
  AnimationClip,
  AnimationMixer,
  DataTexture,
  Group,
  LoopRepeat,
  Object3D,
  PerspectiveCamera,
  Scene,
  Vector3,
} from 'three';

import { loadGltf } from './asset-loader';
import { Obstacle } from './scene-builder';
import { toonify } from './toon';

const CHARACTER_URL = 'models/character.glb';

/**
 * Personaje local controlado con WASD/flechas, con cámara en tercera persona
 * que lo sigue suavemente. Carga un .glb riggeado (CC0) y reproduce idle/walk
 * con AnimationMixer; mientras carga, el grupo existe pero vacío.
 */
export class PlayerController {
  private readonly body = new Group();
  private readonly keys = new Set<string>();
  private readonly velocity = new Vector3();
  private readonly camTarget = new Vector3();
  private readonly camDesired = new Vector3();

  private readonly speed = 14; // unidades/segundo
  private heading = 0;

  private mixer?: AnimationMixer;
  private idleAction?: AnimationAction;
  private walkAction?: AnimationAction;
  private current?: AnimationAction;

  private readonly disposables: { dispose: () => void }[] = [];
  private readonly onKeyDown = (e: KeyboardEvent) => this.setKey(e, true);
  private readonly onKeyUp = (e: KeyboardEvent) => this.setKey(e, false);

  private readonly playerRadius = 1.2;

  constructor(
    private readonly scene: Scene,
    private readonly camera: PerspectiveCamera,
    private readonly worldRadius: number,
    private readonly gradient: DataTexture,
    private readonly obstacles: Obstacle[],
    /** Se llama cuando el modelo está listo, con sus meshes (para outline). */
    private readonly onReady?: (character: Object3D) => void,
  ) {
    scene.add(this.body);
    void this.loadCharacter();
    window.addEventListener('keydown', this.onKeyDown);
    window.addEventListener('keyup', this.onKeyUp);
  }

  private async loadCharacter(): Promise<void> {
    try {
      const model = await loadGltf(CHARACTER_URL);
      const char = model.scene;
      char.scale.setScalar(0.55);
      char.traverse((o) => {
        o.castShadow = true;
      });
      const mats = toonify(char, this.gradient);
      this.disposables.push(...mats);
      this.body.add(char);

      this.mixer = new AnimationMixer(char);
      this.idleAction = this.makeAction(model.animations, 'Idle');
      this.walkAction = this.makeAction(model.animations, 'Walking');
      this.current = this.idleAction;
      this.current?.play();

      this.onReady?.(char);
    } catch {
      // Si el modelo falla, el mundo sigue navegable sin personaje visible.
    }
  }

  private makeAction(clips: AnimationClip[], name: string): AnimationAction | undefined {
    if (!this.mixer) return undefined;
    const clip = AnimationClip.findByName(clips, name) ?? clips[0];
    if (!clip) return undefined;
    const action = this.mixer.clipAction(clip);
    action.setLoop(LoopRepeat, Infinity);
    return action;
  }

  private setKey(e: KeyboardEvent, down: boolean): void {
    const k = e.key.toLowerCase();
    if (['w', 'a', 's', 'd', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright'].includes(k)) {
      if (down) this.keys.add(k);
      else this.keys.delete(k);
      e.preventDefault();
    }
  }

  /** Avanza la simulación, anima y reposiciona la cámara. Llamar cada frame. */
  update(dt: number): void {
    const forward =
      (this.keys.has('w') || this.keys.has('arrowup') ? 1 : 0) +
      (this.keys.has('s') || this.keys.has('arrowdown') ? -1 : 0);
    const strafe =
      (this.keys.has('d') || this.keys.has('arrowright') ? 1 : 0) +
      (this.keys.has('a') || this.keys.has('arrowleft') ? -1 : 0);

    this.velocity.set(strafe, 0, -forward);
    const moving = this.velocity.lengthSq() > 0;
    if (moving) {
      this.velocity.normalize().multiplyScalar(this.speed * dt);
      this.body.position.add(this.velocity);

      const r = Math.hypot(this.body.position.x, this.body.position.z);
      if (r > this.worldRadius) {
        this.body.position.multiplyScalar(this.worldRadius / r);
      }

      this.resolveCollisions();

      this.heading = Math.atan2(this.velocity.x, this.velocity.z);
      this.body.rotation.y = this.heading;
    }

    this.setAnimation(moving ? this.walkAction : this.idleAction);
    this.mixer?.update(dt);
    this.updateCamera(dt);
  }

  /** Empuja al jugador fuera de cualquier casa con la que se solape. */
  private resolveCollisions(): void {
    for (const o of this.obstacles) {
      const dx = this.body.position.x - o.x;
      const dz = this.body.position.z - o.z;
      const dist = Math.hypot(dx, dz);
      const min = o.radius + this.playerRadius;
      if (dist > 0 && dist < min) {
        const push = (min - dist) / dist;
        this.body.position.x += dx * push;
        this.body.position.z += dz * push;
      }
    }
  }

  private setAnimation(next?: AnimationAction): void {
    if (!next || next === this.current) return;
    next.reset();
    next.enabled = true;
    next.setEffectiveWeight(1);
    if (this.current) {
      this.current.crossFadeTo(next, 0.2, false);
    }
    next.play();
    this.current = next;
  }

  private updateCamera(dt: number): void {
    this.camDesired.set(
      this.body.position.x,
      this.body.position.y + 7,
      this.body.position.z + 14,
    );
    const lerp = 1 - Math.pow(0.0015, dt);
    this.camera.position.lerp(this.camDesired, lerp);

    this.camTarget.set(this.body.position.x, this.body.position.y + 2, this.body.position.z);
    this.camera.lookAt(this.camTarget);
  }

  dispose(): void {
    window.removeEventListener('keydown', this.onKeyDown);
    window.removeEventListener('keyup', this.onKeyUp);
    this.mixer?.stopAllAction();
    this.scene.remove(this.body);
    for (const d of this.disposables) d.dispose();
  }
}
