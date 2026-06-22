/**
 * Registro de "lobbies" (mapas) que el jugador elige antes de entrar al mundo.
 *
 * - `base`: escena procedural cel-shaded (Pallet Town generada con primitivas).
 * - el resto: mapas .glb reales (Sketchfab, comprimidos con meshopt) que se
 *   cargan, auto-escalan y centran sobre el suelo manteniendo el mismo
 *   entorno (cielo, luces, niebla, partículas) y el mismo personaje/criaturas.
 *
 * Para sumar un mapa nuevo: optimizarlo (gltf-transform optimize --compress
 * meshopt), dejarlo en assets/models/ y agregar una entrada acá. Cero cambios
 * en el engine.
 */
export type LobbyId = 'base' | 'battle' | 'circus';

export interface LobbyDef {
  id: LobbyId;
  /** Nombre visible en el selector. */
  name: string;
  /** Descripción corta bajo el nombre. */
  description: string;
  /** Emoji decorativo para la tarjeta del selector. */
  emoji: string;
  /** 'procedural' = escena generada; 'glb' = mapa externo. */
  kind: 'procedural' | 'glb';
  /** Nombre del archivo .glb (sin ruta; solo kind 'glb'). Se resuelve con modelUrl(). */
  url?: string;
  /**
   * Tamaño objetivo del lado XZ del mapa tras auto-escalar (solo 'glb').
   * El radio jugable se deriva de esto.
   */
  footprint?: number;
  /** Radio jugable: el personaje no sale de este círculo. */
  worldRadius: number;
  /** Corrección de altura fina tras apoyar el mapa en y=0 (solo 'glb'). */
  yOffset?: number;
  /** Color de fondo/niebla del cielo para el mapa. */
  sky?: number;
  /** Máximo de jugadores simultáneos. Sin valor = ilimitado. */
  maxPlayers?: number;
  /**
   * Multiplica el tamaño del personaje (y la distancia de cámara) para que sea
   * proporcional al mapa. Los mapas .glb son grandes con edificios chicos: un
   * personaje "de mundo" se ve gigante, así que se achica. Default 1.
   */
  entityScale?: number;
}

export const LOBBIES: LobbyDef[] = [
  {
    id: 'base',
    name: 'Pueblo Paleta',
    description: 'El mundo cel-shaded original: casas, centro Pokémon, gimnasio y criaturas.',
    emoji: '🏡',
    kind: 'procedural',
    worldRadius: 140,
    maxPlayers: 10,
  },
  {
    id: 'battle',
    name: 'Arena de Combate',
    description: 'Mapa de batalla amplio y plano, perfecto para encuentros.',
    emoji: '⚔️',
    kind: 'glb',
    url: 'lobby-battle.glb',
    footprint: 240,
    worldRadius: 110,
    sky: 0xbfe3f0,
    entityScale: 0.5,
  },
  {
    id: 'circus',
    name: 'Circo',
    description: 'Carpa de circo colorida con atracciones alrededor de la pista.',
    emoji: '🎪',
    kind: 'glb',
    url: 'lobby-circus.glb',
    footprint: 260,
    worldRadius: 120,
    sky: 0xe6d2ec,
    entityScale: 0.5,
  },
];

export function getLobby(id: LobbyId): LobbyDef {
  return LOBBIES.find((l) => l.id === id) ?? LOBBIES[0];
}
