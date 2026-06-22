import {
  Color,
  DataTexture,
  Mesh,
  MeshStandardMaterial,
  MeshToonMaterial,
  NearestFilter,
  Object3D,
  RedFormat,
  Texture,
} from 'three';

/**
 * Crea una textura de rampa con N escalones para dar el corte "cel" duro
 * (bandas de luz) a MeshToonMaterial. Más escalones = transición más suave.
 */
export function createToonGradient(steps = 4): DataTexture {
  const data = new Uint8Array(steps);
  for (let i = 0; i < steps; i++) {
    data[i] = Math.round((i / (steps - 1)) * 255);
  }
  const tex = new DataTexture(data, steps, 1, RedFormat);
  tex.magFilter = NearestFilter;
  tex.minFilter = NearestFilter;
  tex.generateMipmaps = false;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Convierte todos los materiales de un objeto (p. ej. un .glb cargado) a
 * MeshToonMaterial, preservando color y textura, para que reciba el cel-shading
 * con la rampa dada. Soporta SkinnedMesh (el renderer añade skinning solo).
 * Devuelve los materiales creados para poder liberarlos en dispose().
 */
export function toonify(root: Object3D, gradient: DataTexture): MeshToonMaterial[] {
  const created: MeshToonMaterial[] = [];
  const cache = new Map<string, MeshToonMaterial>();

  root.traverse((o) => {
    const mesh = o as Mesh;
    if (!(mesh as unknown as { isMesh?: boolean }).isMesh || !mesh.material) return;

    const srcMats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
    const newMats = srcMats.map((src) => {
      const key = src.uuid;
      const hit = cache.get(key);
      if (hit) return hit;

      const s = src as MeshStandardMaterial;
      const toon = new MeshToonMaterial({
        color: s.color ? s.color.clone() : new Color(0xffffff),
        map: (s.map as Texture) ?? null,
        // Conservar el normalMap del material original: MeshToonMaterial lo
        // soporta y le devuelve relieve/detalle de superficie (antes se tiraba,
        // por eso los modelos se veían planos/lavados).
        normalMap: (s.normalMap as Texture) ?? null,
        normalScale: s.normalScale ? s.normalScale.clone() : undefined,
        gradientMap: gradient,
        transparent: s.transparent,
        opacity: s.opacity,
        vertexColors: s.vertexColors,
      });
      cache.set(key, toon);
      created.push(toon);
      return toon;
    });

    mesh.material = Array.isArray(mesh.material) ? newMats : newMats[0];
  });

  return created;
}
