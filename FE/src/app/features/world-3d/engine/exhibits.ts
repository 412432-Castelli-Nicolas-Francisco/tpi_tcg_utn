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

/**
 * Pokémon (o criaturas) que se exhiben en el museo, en orden. Se planta UNO POR
 * PEDESTAL, sin repetir: el pedestal i muestra EXHIBITS[i]. Los pedestales que
 * sobran quedan vacíos, listos para sumar más Pokémon (la estructura del museo
 * —pedestales, camino— ya está; solo hay que agregar entradas acá).
 *
 * TODO(plan Pokémon): reemplazar/ampliar con los .glb oficiales (ver pipeline
 * SCVI). Reglas: una entrada por Pokémon SIN duplicar; dejar las actuales;
 * verificar que cada modelo renderice (un bbox con geometría perdida lejos hace
 * que el auto-escalado lo deje microscópico → invisible); un modelo sin
 * animación queda estático (Pikachu del dump no trae animaciones).
 */
interface ExhibitDef {
  /** Nombre del archivo .glb (sin ruta); se resuelve con modelUrl() al cargar. */
  url: string;
  name: string;
  /** Altura objetivo en unidades de mundo (jugador = 4). Default: 3. */
  targetHeight?: number;
}

// Alturas en unidades de mundo. El jugador mide 4 unidades → Pikachu es pequeño,
// Snorlax/Charizard son más altos que el jugador.
const EXHIBITS: ExhibitDef[] = [
  { url: 'creature-bulbasaur.glb', name: 'Bulbasaur', targetHeight: 2.5 },
  { url: 'creature-ivysaur.glb',   name: 'Ivysaur',   targetHeight: 3.0 },
  { url: 'creature-venusaur.glb',  name: 'Venusaur',  targetHeight: 4.0 },
  { url: 'creature-charmander.glb',name: 'Charmander',targetHeight: 2.5 },
  { url: 'creature-charmeleon.glb',name: 'Charmeleon',targetHeight: 3.0 },
  { url: 'creature-squirtle.glb',  name: 'Squirtle',  targetHeight: 2.5 },
  { url: 'creature-wartortle.glb', name: 'Wartortle', targetHeight: 3.0 },
  { url: 'creature-blastoise.glb', name: 'Blastoise', targetHeight: 4.5 },
  { url: 'creature-ekans.glb',     name: 'Ekans',     targetHeight: 3.5 },
  { url: 'creature-arbok.glb',     name: 'Arbok',     targetHeight: 5.0 },
  { url: 'creature-raichu.glb',    name: 'Raichu',    targetHeight: 2.5 },
  { url: 'creature-sandshrew.glb', name: 'Sandshrew', targetHeight: 2.0 },
  { url: 'creature-sandslash.glb', name: 'Sandslash', targetHeight: 3.5 },
  { url: 'creature-clefairy.glb',  name: 'Clefairy',  targetHeight: 2.5 },
  { url: 'creature-clefable.glb',  name: 'Clefable',  targetHeight: 3.5 },
  { url: 'creature-vulpix.glb',    name: 'Vulpix',    targetHeight: 2.0 },
  { url: 'creature-ninetales.glb',  name: 'Ninetales',  targetHeight: 3.5 },
  { url: 'creature-jigglypuff.glb',  name: 'Jigglypuff',  targetHeight: 2.0 },
  { url: 'creature-wigglytuff.glb',  name: 'Wigglytuff',  targetHeight: 3.0 },
  { url: 'creature-oddish.glb',      name: 'Oddish',      targetHeight: 1.5 },
  { url: 'creature-vileplume.glb',   name: 'Vileplume',   targetHeight: 3.0 },
  { url: 'creature-venonat.glb',     name: 'Venonat',     targetHeight: 2.5 },
  { url: 'creature-venomoth.glb',    name: 'Venomoth',    targetHeight: 3.5 },
  { url: 'creature-diglett.glb',     name: 'Diglett',     targetHeight: 1.5 },
  { url: 'creature-pikachu.glb',     name: 'Pikachu',     targetHeight: 2.0 },
  { url: 'creature-gengar.glb',    name: 'Gengar',    targetHeight: 3.5 },
  { url: 'creature-eevee.glb',     name: 'Eevee',     targetHeight: 2.0 },
  { url: 'creature-lucario.glb',   name: 'Lucario',   targetHeight: 4.0 },
  { url: 'creature-snorlax.glb',   name: 'Snorlax',   targetHeight: 4.5 },
  { url: 'creature-mewtwo.glb',    name: 'Mewtwo',    targetHeight: 4.5 },
  { url: 'creature-umbreon.glb',   name: 'Umbreon',   targetHeight: 2.5 },
  { url: 'creature-gardevoir.glb', name: 'Gardevoir', targetHeight: 4.0 },
  { url: 'creature-charizard.glb', name: 'Charizard', targetHeight: 5.5 },
  { url: 'creature-horse.glb',     name: 'Caballo',   targetHeight: 4.5 },
  { url: 'creature-parrot.glb',    name: 'Loro',      targetHeight: 2.5 },
  { url: 'creature-flamingo.glb',  name: 'Flamenco',  targetHeight: 4.0 },
];

/** Distancia a la cámara dentro de la cual se animan (más lejos: congeladas). */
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

/**
 * Planta criaturas como exhibición sobre los pedestales del museo: cada una
 * MIRA HACIA EL CENTRO de la avenida, reproduce su animación base (idle) y
 * tiene un cartel con su nombre sobre la base. Para rendir con muchos
 * Pokémon, solo se animan las que están cerca de la cámara.
 */
export class ExhibitManager {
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
      const def = EXHIBITS[i];
      if (!def) break; // sin repetir: pedestales restantes quedan vacíos
      try {
        let base = cache.get(def.url);
        if (!base) {
          const model = await loadGltf(modelUrl(def.url), { forceOpaque: true });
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
        root.rotation.y = spot.facing; // mira al centro de la avenida
        this.scene.add(root);

        let mixer: AnimationMixer | undefined;
        if (base.clip) {
          mixer = new AnimationMixer(root);
          const action = mixer.clipAction(base.clip);
          action.time = Math.random() * (base.clip.duration || 1);
          action.play();
        }

        // Cartel con el nombre encima del Pokémon.
        const label = this.makeNameLabel(def.name);
        label.position.set(spot.x, spot.baseY + base.foot + base.height + 0.6, spot.z);
        this.scene.add(label);

        this.exhibits.push({ root, mixer, label });
      } catch {
        // Si un modelo falla, el resto del museo sigue.
      }
    }
  }

  /** Solo anima las exhibiciones cercanas a la cámara (resto: congeladas). */
  update(dt: number, cameraPos: Vector3): void {
    for (const ex of this.exhibits) {
      if (!ex.mixer) continue;
      this.tmp.copy(ex.root.position).sub(cameraPos);
      if (this.tmp.lengthSq() <= ANIM_CULL_DIST * ANIM_CULL_DIST) {
        ex.mixer.update(dt);
      }
    }
  }

  /** Sprite-billboard con el nombre dentro de una píldora oscura. */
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
    c.fillStyle = 'rgba(21,17,12,0.78)';
    c.beginPath();
    c.moveTo(r, 0);
    c.arcTo(canvas.width, 0, canvas.width, canvas.height, r);
    c.arcTo(canvas.width, canvas.height, 0, canvas.height, r);
    c.arcTo(0, canvas.height, 0, 0, r);
    c.arcTo(0, 0, canvas.width, 0, r);
    c.closePath();
    c.fill();
    c.fillStyle = '#ffe89a';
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
