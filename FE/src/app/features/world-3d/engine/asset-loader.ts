import { AnimationClip, Group, Material, Mesh, MeshStandardMaterial } from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';

import { environment } from '../../../../environments/environment';

export interface LoadedModel {
  scene: Group;
  animations: AnimationClip[];
}

/**
 * Resuelve la URL final de un modelo a partir de su nombre de archivo, usando
 * la base configurada por environment. En dev apunta a los assets locales
 * ('models'); en prod al bucket de MinIO ('/minio/codemon-models'). Las specs
 * de cada módulo guardan solo el nombre ('creature-pikachu.glb') y envuelven
 * con esta función justo antes de cargar, sin esparcir environment por todos
 * lados.
 */
export function modelUrl(file: string): string {
  return `${environment.modelsUrl}/${file}`;
}

/**
 * Carga un .glb con GLTFLoader. Punto único de entrada para modelos reales:
 * cuando se quieran swappear los placeholders por más assets (Mixamo / CC0),
 * se agregan acá sin tocar el resto del engine.
 *
 * Registra el MeshoptDecoder: los mapas de lobby están comprimidos con
 * EXT_meshopt_compression (gltf-transform) para bajar de decenas de MB a pocos.
 */
export function loadGltf(url: string, opts: { forceOpaque?: boolean } = {}): Promise<LoadedModel> {
  const loader = new GLTFLoader();
  loader.setMeshoptDecoder(MeshoptDecoder);
  return new Promise<LoadedModel>((resolve, reject) => {
    loader.load(
      url,
      (gltf) => {
        if (opts.forceOpaque) normalizeSolidMaterials(gltf.scene as Group);
        resolve({ scene: gltf.scene as Group, animations: gltf.animations });
      },
      undefined,
      (err) => reject(err),
    );
  });
}

/**
 * Muchos de los modelos de Pokémon vienen con `alphaMode: BLEND` aunque sean
 * sólidos (la conversión a glTF lo marcó por defecto). Three.js los renderiza
 * como transparentes: con `depthWrite` apagado y blending, se ve "a través" del
 * modelo y las partes se dibujan en orden incorrecto — texturas sucias. Pikachu
 * (OPAQUE) es el único que se ve bien por eso.
 *
 * Acá forzamos a opaco todo material sólido, dejando transparencia real solo a
 * los que de verdad la necesitan (p. ej. el fuego de Charizard).
 */
function normalizeSolidMaterials(root: Group): void {
  root.traverse((obj) => {
    const mesh = obj as Mesh;
    if (!mesh.isMesh) return;
    const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
    for (const mat of mats as Material[]) {
      if (!mat || !mat.transparent) continue;
      // Transparencia legítima que NO hay que tocar:
      //  - fire/flame/glow/aura: efectos translúcidos (p. ej. fuego de Charizard).
      //  - eye/pupil/iris/cornea: el ojo es un mesh-capa que se dibuja ENCIMA del
      //    cuerpo con depthWrite off; forzarlo a opaco lo mete en z-fighting con
      //    el cuerpo y la pupila desaparece. Su color viene de vertex-colors.
      if (/fire|flame|glow|aura|eye|pupil|iris|cornea/i.test(mat.name)) continue;
      mat.transparent = false;
      mat.depthWrite = true;
      const std = mat as MeshStandardMaterial;
      if (typeof std.alphaTest === 'number') std.alphaTest = 0;
      mat.needsUpdate = true;
    }
  });
}
