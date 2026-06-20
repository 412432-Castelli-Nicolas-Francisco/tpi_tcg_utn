import { AnimationMixer, Box3, Object3D, Scene, Vector3 } from 'three';

import { loadGltf } from './asset-loader';

interface CreatureSpec {
  url: string;
  count: number;
  flying: boolean;
  targetSize: number; // alto/ancho deseado en unidades (auto-escala)
  speed: number;
}

interface Creature {
  root: Object3D;
  mixer?: AnimationMixer; // solo si el modelo trae animación
  target: Vector3;
  speed: number;
  flying: boolean;
  phase: number; // desfase del saltito procedural
}

const SPECS: CreatureSpec[] = [
  { url: 'models/creature-horse.glb', count: 3, flying: false, targetSize: 4, speed: 6 },
  { url: 'models/creature-parrot.glb', count: 4, flying: true, targetSize: 2, speed: 12 },
  { url: 'models/creature-flamingo.glb', count: 3, flying: true, targetSize: 3, speed: 10 },
  // Pikachu (Tipatat Chennavasin, CC-BY) — estático: sin esqueleto, deambula
  // con un saltito procedural ya que no se le puede animar la caminata.
  { url: 'models/creature-pikachu.glb', count: 3, flying: false, targetSize: 2.2, speed: 5 },
];

/**
 * Criaturas que deambulan por el mapa (rol de "NPC"). Cada una carga su .glb,
 * se auto-escala por bounding box y se mueve con wander (waypoints aleatorios).
 * Las que traen animación usan AnimationMixer; las estáticas (sin esqueleto)
 * reciben un saltito procedural para darles vida.
 */
export class CreatureManager {
  private readonly creatures: Creature[] = [];
  private readonly tmp = new Vector3();
  private elapsed = 0;

  constructor(
    private readonly scene: Scene,
    private readonly worldRadius: number,
  ) {}

  async load(): Promise<void> {
    for (const spec of SPECS) {
      try {
        const model = await loadGltf(spec.url);
        const clip = model.animations[0];

        // Auto-escala según el tamaño real del modelo.
        const box = new Box3().setFromObject(model.scene);
        const size = box.getSize(new Vector3());
        const maxDim = Math.max(size.x, size.y, size.z) || 1;
        const scale = spec.targetSize / maxDim;

        for (let i = 0; i < spec.count; i++) {
          const root = model.scene.clone(true);
          root.scale.setScalar(scale);
          root.position.copy(this.randomTarget(spec.flying));

          let mixer: AnimationMixer | undefined;
          if (clip) {
            mixer = new AnimationMixer(root);
            const action = mixer.clipAction(clip);
            action.time = Math.random() * (clip.duration || 1); // desfasar
            action.play();
          }

          this.scene.add(root);
          this.creatures.push({
            root,
            mixer,
            target: this.randomTarget(spec.flying),
            speed: spec.speed,
            flying: spec.flying,
            phase: Math.random() * Math.PI * 2,
          });
        }
      } catch {
        // Si una criatura falla, el resto del mundo sigue.
      }
    }
  }

  update(dt: number): void {
    this.elapsed += dt;
    for (const c of this.creatures) {
      this.tmp.subVectors(c.target, c.root.position);
      if (!c.flying) this.tmp.y = 0;
      const dist = this.tmp.length();

      if (dist < 2) {
        c.target.copy(this.randomTarget(c.flying));
      } else {
        this.tmp.normalize();
        c.root.position.x += this.tmp.x * c.speed * dt;
        c.root.position.z += this.tmp.z * c.speed * dt;
        if (c.flying) c.root.position.y += this.tmp.y * c.speed * dt;
        c.root.rotation.y = Math.atan2(this.tmp.x, this.tmp.z) + Math.PI / 2;
      }

      if (c.mixer) {
        c.mixer.update(dt);
      } else if (!c.flying) {
        // Saltito para criaturas estáticas (sin animación).
        c.root.position.y = Math.abs(Math.sin((this.elapsed + c.phase) * 6)) * 0.6;
      }
    }
  }

  private randomTarget(flying: boolean): Vector3 {
    const angle = Math.random() * Math.PI * 2;
    const r = 15 + Math.random() * (this.worldRadius * 0.8 - 15);
    const y = flying ? 9 + Math.random() * 14 : 0;
    return new Vector3(Math.cos(angle) * r, y, Math.sin(angle) * r);
  }

  dispose(): void {
    for (const c of this.creatures) {
      c.mixer?.stopAllAction();
      this.scene.remove(c.root);
    }
    this.creatures.length = 0;
  }
}
