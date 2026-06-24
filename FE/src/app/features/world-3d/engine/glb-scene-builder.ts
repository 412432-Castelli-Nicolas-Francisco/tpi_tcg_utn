import {
  AmbientLight,
  Box3,
  Color,
  DataTexture,
  DirectionalLight,
  FogExp2,
  Group,
  HemisphereLight,
  Scene,
  Vector3,
} from 'three';

import { loadGltf, modelUrl } from './asset-loader';
import { LobbyDef } from './lobbies';
import {
  buildClouds,
  buildParticles,
  buildSkydome,
  BuiltScene,
  Obstacle,
  TrainerSpot,
} from './scene-builder';

const GROUND = 0x8fc46a;

/**
 * Construye una escena a partir de un mapa .glb externo (kind 'glb'). Reutiliza
 * el mismo entorno cel-shaded que la escena procedural (cielo dome, nubes,
 * niebla, partículas, iluminación) y monta el mapa real auto-escalado y centrado
 * sobre el suelo.
 *
 * Devuelve la BuiltScene de inmediato (entorno listo) y carga el .glb de forma
 * asíncrona: el mapa "aparece" al terminar la descarga, sin bloquear el arranque
 * del engine. Mismo contrato/dispose que buildScene → el world-engine no
 * distingue entre una y otra.
 */
export function buildGlbScene(gradient: DataTexture, def: LobbyDef): BuiltScene {
  const sky = def.sky ?? 0xbfe3f0;
  const scene = new Scene();
  scene.background = new Color(sky);
  scene.fog = new FogExp2(sky, 0.0035);

  const worldRadius = def.worldRadius;
  const disposables: { dispose: () => void }[] = [];

  // ── Iluminación (igual a la escena procedural) ───────────────────────
  scene.add(new HemisphereLight(sky, GROUND, 0.95));
  scene.add(new AmbientLight(0xfff3e0, 0.5));
  const sun = new DirectionalLight(0xffe8c0, 1.1);
  sun.position.set(60, 90, 40);
  scene.add(sun);

  // ── Cielo dome + nubes + partículas ──────────────────────────────────
  const dome = buildSkydome();
  scene.add(dome.mesh);
  disposables.push(dome.geo, dome.mat);

  const clouds = buildClouds(gradient);
  scene.add(clouds.group);
  disposables.push(...clouds.disposables);

  const particles = buildParticles();
  scene.add(particles.points);
  disposables.push(particles.geometry, particles.material);

  // ── Carga asíncrona del mapa real ────────────────────────────────────
  const mapGroup = new Group();
  scene.add(mapGroup);
  const mapDisposables: { dispose: () => void }[] = [];

  if (def.url) {
    void loadMap(def, mapGroup, mapDisposables);
  }

  const update = (elapsed: number) => {
    const y = particles.basePositions;
    const arr = particles.geometry.attributes['position'].array as Float32Array;
    for (let i = 0; i < arr.length; i += 3) {
      arr[i + 1] = y[i + 1] + Math.sin(elapsed * 0.6 + i) * 1.2;
    }
    particles.geometry.attributes['position'].needsUpdate = true;
    particles.points.rotation.y = elapsed * 0.02;

    for (let c = 0; c < clouds.group.children.length; c++) {
      const cloud = clouds.group.children[c];
      cloud.position.x =
        (cloud.userData['ox'] + elapsed * clouds.speeds[c]) % 280 - 140;
      cloud.position.y = cloud.userData['oy'] + Math.sin(elapsed * 0.15 + c) * 1.5;
    }
  };

  const dispose = () => {
    for (const d of disposables) d.dispose();
    for (const d of mapDisposables) d.dispose();
    scene.clear();
  };

  // Mapas externos: sin obstáculos circulares (geometría compleja) y un set
  // genérico de spots para que las criaturas deambulen por el centro.
  const obstacles: Obstacle[] = [];
  const trainerSpots: TrainerSpot[] = [
    { x: 10, z: -4, creatureType: 'pikachu', wanderRadius: 6 },
    { x: -10, z: 6, creatureType: 'bulbasaur', wanderRadius: 6 },
    { x: 0, z: 14, creatureType: 'squirtle', wanderRadius: 6 },
  ];

  // El jugador sigue el relieve del mapa con raycast hacia abajo (player-controller).
  return { scene, worldRadius, obstacles, trainerSpots, museumEntrances: [], ground: mapGroup, update, dispose };
}

/** Descarga el .glb, lo auto-escala/centra sobre y=0 y lo agrega a mapGroup. */
async function loadMap(
  def: LobbyDef,
  mapGroup: Group,
  mapDisposables: { dispose: () => void }[],
): Promise<void> {
  try {
    const model = await loadGltf(modelUrl(def.url!));
    const map = model.scene;

    // Bounding box real para escalar el lado XZ al footprint deseado y
    // apoyar el punto más bajo en y=0.
    const box = new Box3().setFromObject(map);
    const size = box.getSize(new Vector3());
    const footprint = def.footprint ?? 240;
    const scale = footprint / (Math.max(size.x, size.z) || 1);

    map.scale.setScalar(scale);

    // Recalcular box ya escalado para centrar XZ y apoyar en el suelo.
    const scaledBox = new Box3().setFromObject(map);
    const center = scaledBox.getCenter(new Vector3());
    map.position.x -= center.x;
    map.position.z -= center.z;
    map.position.y -= scaledBox.min.y + (def.yOffset ?? 0);

    map.traverse((o) => {
      const mesh = o as { geometry?: { dispose: () => void }; material?: unknown };
      if (mesh.geometry) mapDisposables.push(mesh.geometry as { dispose: () => void });
      const mat = mesh.material as { dispose?: () => void } | { dispose?: () => void }[] | undefined;
      if (Array.isArray(mat)) {
        for (const m of mat) if (m?.dispose) mapDisposables.push(m as { dispose: () => void });
      } else if (mat?.dispose) {
        mapDisposables.push(mat as { dispose: () => void });
      }
    });

    mapGroup.add(map);
  } catch {
    // Si el mapa falla, el entorno (cielo/luces) sigue navegable.
  }
}
