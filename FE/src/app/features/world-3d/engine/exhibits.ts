import { AnimationMixer, Box3, Object3D, Scene, Vector3 } from 'three';
import { clone as cloneSkeleton } from 'three/examples/jsm/utils/SkeletonUtils.js';

import { loadGltf } from './asset-loader';
import { ExhibitSpot } from './scene-builder';

/**
 * Modelos que se exhiben en el museo, en orden. Se reparten cíclicamente entre
 * los pedestales. Cuando se extraigan más Pokémon oficiales (.glb), se agregan
 * acá y aparecen solos en la avenida.
 */
const EXHIBIT_URLS = [
  'models/creature-pikachu.glb',
  'models/creature-horse.glb',
  'models/creature-parrot.glb',
  'models/creature-flamingo.glb',
];

/** Alto objetivo de cada criatura sobre el pedestal (auto-escala el modelo). */
const EXHIBIT_SIZE = 2.4;
/** Velocidad de giro del "plato giratorio" de cada exhibición (rad/s). */
const TURNTABLE_SPEED = 0.4;

interface Exhibit {
  root: Object3D;
  mixer?: AnimationMixer;
}

/**
 * Planta criaturas como exhibición estática sobre los pedestales del museo:
 * cada una gira lentamente (turntable) y reproduce su animación idle. No
 * deambulan ni colisionan. Mismo patrón de carga/clonado que CreatureManager.
 */
export class ExhibitManager {
  private readonly exhibits: Exhibit[] = [];

  constructor(
    private readonly scene: Scene,
    private readonly spots: ExhibitSpot[],
  ) {}

  async load(): Promise<void> {
    // Carga cada modelo una sola vez y lo reusa (clones) en varios pedestales.
    const cache = new Map<string, { scene: Object3D; clip?: import('three').AnimationClip; scale: number; foot: number }>();

    for (let i = 0; i < this.spots.length; i++) {
      const url = EXHIBIT_URLS[i % EXHIBIT_URLS.length];
      try {
        let base = cache.get(url);
        if (!base) {
          const model = await loadGltf(url);
          const box = new Box3().setFromObject(model.scene);
          const size = box.getSize(new Vector3());
          const maxDim = Math.max(size.x, size.y, size.z) || 1;
          const scale = EXHIBIT_SIZE / maxDim;
          base = { scene: model.scene, clip: model.animations[0], scale, foot: -box.min.y * scale };
          cache.set(url, base);
        }

        const spot = this.spots[i];
        const root = cloneSkeleton(base.scene);
        root.scale.setScalar(base.scale);
        root.position.set(spot.x, spot.baseY + base.foot, spot.z);
        root.rotation.y = spot.facing;

        let mixer: AnimationMixer | undefined;
        if (base.clip) {
          mixer = new AnimationMixer(root);
          const action = mixer.clipAction(base.clip);
          action.time = Math.random() * (base.clip.duration || 1);
          action.play();
        }

        this.scene.add(root);
        this.exhibits.push({ root, mixer });
      } catch {
        // Si un modelo falla, el resto del museo sigue.
      }
    }
  }

  update(dt: number): void {
    for (const ex of this.exhibits) {
      ex.root.rotation.y += TURNTABLE_SPEED * dt;
      ex.mixer?.update(dt);
    }
  }

  dispose(): void {
    for (const ex of this.exhibits) {
      ex.mixer?.stopAllAction();
      this.scene.remove(ex.root);
    }
    this.exhibits.length = 0;
  }
}
