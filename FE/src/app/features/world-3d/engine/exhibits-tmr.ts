import {
  AnimationMixer,
  Box3,
  CanvasTexture,
  LinearFilter,
  Object3D,
  Scene,
  Sprite,
  SpriteMaterial,
  Vector3,
} from 'three';
import { clone as cloneSkeleton } from 'three/examples/jsm/utils/SkeletonUtils.js';

import { loadGltf, modelUrl } from './asset-loader';
import { ExhibitSpot } from './scene-builder';

interface ExhibitDefTmr {
  url: string;
  name: string;
  /** Altura objetivo en unidades de mundo (jugador = 4). Default: 3. */
  targetHeight?: number;
}

/** Modelos del museo B — fuente: The Models Resource (DAE → GLB). */
const EXHIBITS_TMR: ExhibitDefTmr[] = [
  { url: 'creature-pikachu-tmr.glb',   name: 'Pikachu',   targetHeight: 2.0 },
  { url: 'creature-gengar-tmr.glb',    name: 'Gengar',    targetHeight: 3.5 },
  { url: 'creature-eevee-tmr.glb',     name: 'Eevee',     targetHeight: 2.0 },
  { url: 'creature-lucario-tmr.glb',   name: 'Lucario',   targetHeight: 4.0 },
  { url: 'creature-snorlax-tmr.glb',   name: 'Snorlax',   targetHeight: 4.5 },
  { url: 'creature-mewtwo-tmr.glb',    name: 'Mewtwo',    targetHeight: 4.5 },
  { url: 'creature-gardevoir-tmr.glb', name: 'Gardevoir', targetHeight: 4.0 },
  { url: 'creature-charizard-tmr.glb', name: 'Charizard', targetHeight: 5.5 },
];

const ANIM_CULL_DIST = 75;

interface Exhibit {
  root: Object3D;
  mixer?: AnimationMixer;
  label: Sprite;
}

interface CachedModel {
  scene: Object3D;
  clip?: import('three').AnimationClip;
  scale: number;
  foot: number;
  height: number;
}

export class ExhibitManagerTmr {
  private readonly exhibits: Exhibit[] = [];
  private readonly disposables: { dispose: () => void }[] = [];
  private readonly tmp = new Vector3();

  constructor(
    private readonly scene: Scene,
    private readonly spots: ExhibitSpot[],
  ) {}

  async load(): Promise<void> {
    const cache = new Map<string, CachedModel>();

    for (let i = 0; i < this.spots.length; i++) {
      const def = EXHIBITS_TMR[i];
      if (!def) break;
      try {
        let base = cache.get(def.url);
        if (!base) {
          const model = await loadGltf(modelUrl(def.url));
          const box = new Box3().setFromObject(model.scene);
          const rawH = box.max.y - box.min.y || 1;
          const target = def.targetHeight ?? 3;
          const scale = target / rawH;
          base = { scene: model.scene, clip: model.animations[0], scale, foot: -box.min.y * scale, height: target };
          cache.set(def.url, base);
        }

        const spot = this.spots[i];
        const root = cloneSkeleton(base.scene);
        root.scale.setScalar(base.scale);
        root.position.set(spot.x, spot.baseY + base.foot, spot.z);
        root.rotation.y = spot.facing;
        this.scene.add(root);

        let mixer: AnimationMixer | undefined;
        if (base.clip) {
          mixer = new AnimationMixer(root);
          const action = mixer.clipAction(base.clip);
          action.time = Math.random() * (base.clip.duration || 1);
          action.play();
        }

        const label = this.makeNameLabel(def.name + ' ②');
        label.position.set(spot.x, spot.baseY + base.foot + base.height + 0.6, spot.z);
        this.scene.add(label);

        this.exhibits.push({ root, mixer, label });
      } catch {
        // modelo falla → pedestal queda vacío
      }
    }
  }

  update(dt: number, cameraPos: Vector3): void {
    for (const ex of this.exhibits) {
      if (!ex.mixer) continue;
      this.tmp.copy(ex.root.position).sub(cameraPos);
      if (this.tmp.lengthSq() <= ANIM_CULL_DIST * ANIM_CULL_DIST) {
        ex.mixer.update(dt);
      }
    }
  }

  private makeNameLabel(text: string): Sprite {
    const font = 52;
    const padX = 28;
    const padY = 18;
    const measure = document.createElement('canvas').getContext('2d') as CanvasRenderingContext2D;
    measure.font = `bold ${font}px system-ui, sans-serif`;
    const textW = measure.measureText(text).width;

    const canvas = document.createElement('canvas');
    canvas.width = Math.ceil(textW + padX * 2);
    canvas.height = font + padY * 2;
    const c = canvas.getContext('2d') as CanvasRenderingContext2D;
    c.font = `bold ${font}px system-ui, sans-serif`;
    c.textBaseline = 'middle';
    const r = canvas.height / 2;
    c.fillStyle = 'rgba(12,30,60,0.82)';  // azul oscuro para distinguir del museo A
    c.beginPath();
    c.moveTo(r, 0);
    c.arcTo(canvas.width, 0, canvas.width, canvas.height, r);
    c.arcTo(canvas.width, canvas.height, 0, canvas.height, r);
    c.arcTo(0, canvas.height, 0, 0, r);
    c.arcTo(0, 0, canvas.width, 0, r);
    c.closePath();
    c.fill();
    c.fillStyle = '#a8d8ff';
    c.fillText(text, padX, canvas.height / 2 + 2);

    const tex = new CanvasTexture(canvas);
    tex.minFilter = LinearFilter;
    const mat = new SpriteMaterial({ map: tex, transparent: true, depthTest: false });
    const sprite = new Sprite(mat);
    const h = 0.7;
    sprite.scale.set(h * (canvas.width / canvas.height), h, 1);
    sprite.renderOrder = 999;
    this.disposables.push(tex, mat);
    return sprite;
  }

  dispose(): void {
    for (const ex of this.exhibits) {
      ex.mixer?.stopAllAction();
      this.scene.remove(ex.root);
      this.scene.remove(ex.label);
    }
    for (const d of this.disposables) d.dispose();
    this.exhibits.length = 0;
  }
}
