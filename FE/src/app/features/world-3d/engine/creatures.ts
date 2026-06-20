import { AnimationMixer, Box3, Object3D, Scene, Vector3 } from 'three';

import { loadGltf } from './asset-loader';

interface CreatureSpec {
  url: string;
  count: number;
  flying: boolean;
  targetSize: number; // alto/ancho deseado (auto-escala)
  speed: number; // solo para los que se deslizan (animados/voladores)
  yawOffset: number; // corrección de orientación del modelo
  wander: number; // radio de deambular alrededor de su "casa"
}

interface Creature {
  root: Object3D;
  mixer?: AnimationMixer;
  flying: boolean;
  speed: number;
  yawOffset: number;
  wander: number;
  footOffset: number; // para apoyar las patas en el piso
  home: Vector3;
  target: Vector3;
  mode: 'hop' | 'glide';
  // estado del saltito (mode 'hop'):
  hopping: boolean;
  hopT: number;
  hopFrom: Vector3;
  hopDir: Vector3;
  pause: number;
}

const HOP_HEIGHT = 0.9;
const HOP_DIST = 1.8;
const HOP_DUR = 0.5;

const SPECS: CreatureSpec[] = [
  { url: 'models/creature-horse.glb', count: 2, flying: false, targetSize: 4, speed: 5, yawOffset: Math.PI / 2, wander: 18 },
  { url: 'models/creature-parrot.glb', count: 4, flying: true, targetSize: 2, speed: 9, yawOffset: Math.PI / 2, wander: 26 },
  { url: 'models/creature-flamingo.glb', count: 2, flying: true, targetSize: 3, speed: 8, yawOffset: Math.PI / 2, wander: 26 },
  // Pokémon estáticos (sin esqueleto): deambulan a saltos hacia donde miran.
  { url: 'models/creature-pikachu.glb', count: 2, flying: false, targetSize: 2.2, speed: 0, yawOffset: Math.PI / 2, wander: 10 },
  { url: 'models/creature-bulbasaur.glb', count: 2, flying: false, targetSize: 2.4, speed: 0, yawOffset: Math.PI / 2, wander: 10 },
  { url: 'models/creature-squirtle.glb', count: 2, flying: false, targetSize: 2.3, speed: 0, yawOffset: Math.PI / 2, wander: 10 },
  { url: 'models/creature-charmander.glb', count: 2, flying: false, targetSize: 2.3, speed: 0, yawOffset: Math.PI / 2, wander: 10 },
  { url: 'models/creature-eevee.glb', count: 2, flying: false, targetSize: 2.2, speed: 0, yawOffset: Math.PI / 2, wander: 10 },
  { url: 'models/creature-bellsprout.glb', count: 1, flying: false, targetSize: 2.4, speed: 0, yawOffset: Math.PI / 2, wander: 10 },
  { url: 'models/creature-magikarp.glb', count: 1, flying: false, targetSize: 2.6, speed: 0, yawOffset: Math.PI / 2, wander: 10 },
  { url: 'models/creature-haunter.glb', count: 1, flying: false, targetSize: 2.6, speed: 0, yawOffset: Math.PI / 2, wander: 10 },
];

/**
 * Criaturas NPC que deambulan en una zona acotada. Las animadas (caballo/aves)
 * se deslizan reproduciendo su clip; las estáticas (Pokémon sin rig) avanzan a
 * saltos en la dirección a la que miran. Todas se apoyan en el piso (footOffset).
 */
export class CreatureManager {
  private readonly creatures: Creature[] = [];
  private readonly tmp = new Vector3();

  constructor(
    private readonly scene: Scene,
    private readonly worldRadius: number,
  ) {}

  async load(): Promise<void> {
    for (const spec of SPECS) {
      try {
        const model = await loadGltf(spec.url);
        const clip = model.animations[0];

        const box = new Box3().setFromObject(model.scene);
        const size = box.getSize(new Vector3());
        const maxDim = Math.max(size.x, size.y, size.z) || 1;
        const scale = spec.targetSize / maxDim;
        const footOffset = -box.min.y * scale; // apoya el punto más bajo en y=0

        for (let i = 0; i < spec.count; i++) {
          const root = model.scene.clone(true);
          root.scale.setScalar(scale);

          let mixer: AnimationMixer | undefined;
          if (clip) {
            mixer = new AnimationMixer(root);
            const action = mixer.clipAction(clip);
            action.time = Math.random() * (clip.duration || 1);
            action.play();
          }

          const home = this.randomHome(spec.flying);
          const c: Creature = {
            root,
            mixer,
            flying: spec.flying,
            speed: spec.speed,
            yawOffset: spec.yawOffset,
            wander: spec.wander,
            footOffset,
            home,
            target: home.clone(),
            mode: !mixer && !spec.flying ? 'hop' : 'glide',
            hopping: false,
            hopT: 0,
            hopFrom: new Vector3(),
            hopDir: new Vector3(),
            pause: Math.random() * 0.8,
          };
          this.pickTarget(c);
          root.position.copy(c.target);
          if (!spec.flying) root.position.y = footOffset;
          this.scene.add(root);
          this.creatures.push(c);
        }
      } catch {
        // Si una criatura falla, el resto del mundo sigue.
      }
    }
  }

  update(dt: number): void {
    for (const c of this.creatures) {
      if (c.mode === 'glide') this.updateGlide(c, dt);
      else this.updateHop(c, dt);
    }
  }

  private updateGlide(c: Creature, dt: number): void {
    this.tmp.subVectors(c.target, c.root.position);
    if (!c.flying) this.tmp.y = 0;
    const dist = this.tmp.length();
    if (dist < 2) {
      this.pickTarget(c);
    } else {
      this.tmp.normalize();
      c.root.position.x += this.tmp.x * c.speed * dt;
      c.root.position.z += this.tmp.z * c.speed * dt;
      if (c.flying) c.root.position.y += this.tmp.y * c.speed * dt;
      c.root.rotation.y = Math.atan2(this.tmp.x, this.tmp.z) + c.yawOffset;
    }
    if (!c.flying) c.root.position.y = c.footOffset;
    c.mixer?.update(dt);
  }

  private updateHop(c: Creature, dt: number): void {
    if (c.hopping) {
      c.hopT += dt / HOP_DUR;
      const t = Math.min(c.hopT, 1);
      c.root.position.x = c.hopFrom.x + c.hopDir.x * HOP_DIST * t;
      c.root.position.z = c.hopFrom.z + c.hopDir.z * HOP_DIST * t;
      c.root.position.y = c.footOffset + Math.sin(t * Math.PI) * HOP_HEIGHT;
      if (t >= 1) {
        c.hopping = false;
        c.root.position.y = c.footOffset;
        c.pause = 0.3 + Math.random() * 0.5;
      }
      return;
    }

    c.pause -= dt;
    if (c.pause > 0) return;

    this.tmp.subVectors(c.target, c.root.position);
    this.tmp.y = 0;
    if (this.tmp.length() < HOP_DIST * 1.3) this.pickTarget(c);

    this.tmp.subVectors(c.target, c.root.position);
    this.tmp.y = 0;
    if (this.tmp.lengthSq() > 1e-4) this.tmp.normalize();
    c.root.rotation.y = Math.atan2(this.tmp.x, this.tmp.z) + c.yawOffset;
    c.hopDir.copy(this.tmp);
    c.hopFrom.copy(c.root.position);
    c.hopT = 0;
    c.hopping = true;
  }

  /** Elige un nuevo objetivo cerca de la "casa" de la criatura (deambular acotado). */
  private pickTarget(c: Creature): void {
    const a = Math.random() * Math.PI * 2;
    const r = Math.random() * c.wander;
    const x = c.home.x + Math.cos(a) * r;
    const z = c.home.z + Math.sin(a) * r;
    const y = c.flying ? 9 + Math.random() * 12 : 0;
    c.target.set(x, y, z);
  }

  private randomHome(flying: boolean): Vector3 {
    const a = Math.random() * Math.PI * 2;
    const r = 18 + Math.random() * (this.worldRadius * 0.7 - 18);
    const y = flying ? 12 + Math.random() * 10 : 0;
    return new Vector3(Math.cos(a) * r, y, Math.sin(a) * r);
  }

  dispose(): void {
    for (const c of this.creatures) {
      c.mixer?.stopAllAction();
      this.scene.remove(c.root);
    }
    this.creatures.length = 0;
  }
}
