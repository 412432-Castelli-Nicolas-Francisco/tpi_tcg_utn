import { AnimationClip, Group } from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';

export interface LoadedModel {
  scene: Group;
  animations: AnimationClip[];
}

/**
 * Carga un .glb con GLTFLoader. Punto único de entrada para modelos reales:
 * cuando se quieran swappear los placeholders por más assets (Mixamo / CC0),
 * se agregan acá sin tocar el resto del engine.
 *
 * Registra el MeshoptDecoder: los mapas de lobby están comprimidos con
 * EXT_meshopt_compression (gltf-transform) para bajar de decenas de MB a pocos.
 */
export function loadGltf(url: string): Promise<LoadedModel> {
  const loader = new GLTFLoader();
  loader.setMeshoptDecoder(MeshoptDecoder);
  return new Promise<LoadedModel>((resolve, reject) => {
    loader.load(
      url,
      (gltf) => resolve({ scene: gltf.scene as Group, animations: gltf.animations }),
      undefined,
      (err) => reject(err),
    );
  });
}
