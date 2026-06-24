import {
  AmbientLight,
  BackSide,
  BoxGeometry,
  BufferAttribute,
  BufferGeometry,
  Color,
  ConeGeometry,
  CylinderGeometry,
  DataTexture,
  DirectionalLight,
  Euler,
  FogExp2,
  Group,
  HemisphereLight,
  InstancedMesh,
  Matrix4,
  Mesh,
  MeshBasicMaterial,
  MeshToonMaterial,
  Object3D,
  PlaneGeometry,
  Points,
  PointsMaterial,
  Quaternion,
  Scene,
  SphereGeometry,
  Vector3,
} from 'three';

/** Obstáculo circular para colisión simple (casas). */
export interface Obstacle {
  x: number;
  z: number;
  radius: number;
}

/** Posición fija donde una criatura deambula cerca del punto de interés. */
export interface TrainerSpot {
  x: number;
  z: number;
  creatureType: 'pikachu' | 'bird' | 'bulbasaur' | 'squirtle' | 'charmander';
  wanderRadius: number;
}

/** Entrada (arco) de un museo: dónde se planta el entrenador-guía. */
export interface MuseumEntrance {
  x: number;
  z: number;
  /** Índice de generación (0=Gen1 … 3=Gen4). */
  genIndex: number;
}

/** Pedestal del museo: dónde se planta una criatura como exhibición estática. */
export interface ExhibitSpot {
  x: number;
  z: number;
  /** Yaw inicial para que mire hacia el centro de la avenida. */
  facing: number;
  /** Altura de la tapa del pedestal donde se apoyan los pies del modelo. */
  baseY: number;
}

// ── Avenida-museo (mundo base): corredor norte con pedestales a los lados ──
// El largo de cada museo se deriva de cuántos Pokémon tiene su generación
// (buildScene recibe los conteos y dimensiona cada corredor + el mundo a medida,
// sin pedestales sobrantes). Antes era fijo en 340 pares (680 pedestales) por
// museo, lo que generaba geometría y mundo enormes al pedo.
const MUSEUM_X_HALF = 5;        // medio ancho del camino pavimentado
const MUSEUM_Z_START = -40;     // entrada (junto al Centro Pokémon)
const MUSEUM_PAIRS_FALLBACK = 8; // pares por defecto si no se pasan conteos
const MUSEUM_ROW_GAP = 18;      // separación entre filas de pedestales (holgada
                                // para que un Pokémon grande no roce al vecino)
const MUSEUM_PEDESTAL_X = 9;    // separación lateral de los pedestales
const MUSEUM_PEDESTAL_TOP = 1.4;
const MUSEUM_FIRST_Z = MUSEUM_Z_START - 10;                         // primer pedestal
/** Tramo de camino abierto (sin pedestales) más allá del último, para poder
 * seguir caminando un poco más allá del museo. */
const MUSEUM_END_RUN = 90;
/** Cantidad de pares (pedestales por lado) que necesita una generación con
 * `count` Pokémon: 2 por par (izq+der), +1 par de margen, mínimo 2. */
function pairsForCount(count: number): number {
  return count > 0 ? Math.max(2, Math.ceil(count / 2) + 1) : 2;
}
// Largo/alcance del mundo: se RECALCULAN en buildScene según el museo más largo.
let MUSEUM_Z_END = MUSEUM_FIRST_Z - (MUSEUM_PAIRS_FALLBACK - 1) * MUSEUM_ROW_GAP - 10;
let MUSEUM_REACH = Math.abs(MUSEUM_Z_END) + MUSEUM_END_RUN + 50;

/** Desplazamiento en X de cada museo: A=Gen1, B=Gen2, C=Gen3, D=Gen4. */
const MUSEUM_X_OFFSETS = [0, 35, 70, 105] as const;

/** True si (x,z) cae dentro de cualquier corredor de museo (para excluir árboles/pasto). */
function inMuseumCorridor(x: number, z: number): boolean {
  if (z > MUSEUM_Z_START + 2 || z < MUSEUM_Z_END - MUSEUM_END_RUN - 4) return false;
  const halfBand = MUSEUM_PEDESTAL_X + 12;
  return MUSEUM_X_OFFSETS.some(ox => Math.abs(x - ox) <= halfBand);
}

/** Zona ampliada alrededor del museo: excluye árboles cerca de la entrada y sus laterales. */
function inMuseumArea(x: number, z: number): boolean {
  if (z > MUSEUM_Z_START + 25 || z < MUSEUM_Z_END - MUSEUM_END_RUN - 4) return false;
  const halfBand = MUSEUM_PEDESTAL_X + 32;
  return MUSEUM_X_OFFSETS.some(ox => Math.abs(x - ox) <= halfBand);
}

/**
 * Construye una escena procedural con estética cel-shaded (Ghibli/soft-cartoon)
 * usando solo primitivas: suelo, colinas, árboles low-poly instanciados,
 * partículas flotantes, niebla e iluminación. Cero modelos externos.
 *
 * Devuelve los recursos creados para poder liberarlos en dispose().
 */
export interface BuiltScene {
  scene: Scene;
  /** Radio jugable: el personaje se mantiene dentro de este círculo. */
  worldRadius: number;
  /** Casas/obstáculos para colisión del jugador. */
  obstacles: Obstacle[];
  /** Posiciones fijas donde criaturas deambulan (para world-engine). */
  trainerSpots: TrainerSpot[];
  /** Pedestales del Museo A (Gen 1). */
  exhibitSpots?: ExhibitSpot[];
  /** Pedestales del Museo B (Gen 2). */
  exhibitSpots2?: ExhibitSpot[];
  /** Pedestales del Museo C (Gen 3). */
  exhibitSpots3?: ExhibitSpot[];
  /** Pedestales del Museo D (Gen 4). */
  exhibitSpots4?: ExhibitSpot[];
  /** Entradas de cada museo (para plantar un entrenador-guía). */
  museumEntrances: MuseumEntrance[];
  /**
   * Objeto sobre el que el jugador "sigue el terreno" (raycast hacia abajo).
   * Solo lo usan los mapas .glb con relieve; la escena procedural es plana y lo
   * deja undefined → el jugador camina sobre y=0.
   */
  ground?: Object3D;
  /** Función a llamar cada frame con delta (s) para animar partículas, etc. */
  update: (elapsed: number) => void;
  dispose: () => void;
}

const SKY    = 0xbfe3f0;
const SKY_TOP = 0x7bbde8;  // azul más saturado en el cénit
const GROUND  = 0x8fc46a;

export function buildScene(
  gradient: DataTexture,
  museumExhibitCounts?: readonly number[],
): BuiltScene {
  const scene = new Scene();
  scene.background = new Color(SKY);
  scene.fog = new FogExp2(SKY, 0.006);

  // Dimensionar cada museo (A/B/C/D) según cuántos Pokémon tiene su generación,
  // sin pedestales sobrantes. El mundo (radio/suelo/zona de exclusión) se limita
  // al museo MÁS LARGO. Si no se pasan conteos, se usa el fallback.
  const museumPairs = [0, 1, 2, 3].map((i) =>
    pairsForCount(museumExhibitCounts?.[i] ?? MUSEUM_PAIRS_FALLBACK * 2),
  );
  const maxPairs = Math.max(...museumPairs);
  MUSEUM_Z_END = MUSEUM_FIRST_Z - (maxPairs - 1) * MUSEUM_ROW_GAP - 10;
  MUSEUM_REACH = Math.abs(MUSEUM_Z_END) + MUSEUM_END_RUN + 50;

  // El radio crece para que toda la avenida-museo (al norte) quede jugable.
  const worldRadius = Math.max(140, MUSEUM_REACH);
  const disposables: { dispose: () => void }[] = [];

  // ── Iluminación (cartoon: cielo/suelo + sol direccional cálido) ───────
  const hemi = new HemisphereLight(SKY, GROUND, 0.9);
  scene.add(hemi);

  const ambient = new AmbientLight(0xfff3e0, 0.4);
  scene.add(ambient);

  const sun = new DirectionalLight(0xffe8c0, 1.15);
  sun.position.set(40, 70, 25);
  scene.add(sun);

  // ── Cielo dome con gradiente de color ────────────────────────────────
  const sky = buildSkydome();
  scene.add(sky.mesh);
  disposables.push(sky.geo, sky.mat);

  // ── Nubes animadas ────────────────────────────────────────────────────
  const clouds = buildClouds(gradient);
  scene.add(clouds.group);
  disposables.push(...clouds.disposables);

  // ── Suelo base (cubre hasta el fondo de la avenida-museo) ─────────────
  const groundSize = Math.max(400, MUSEUM_REACH * 2 + 200);
  const groundGeo = new PlaneGeometry(groundSize, groundSize, 1, 1);
  const groundMat = new MeshToonMaterial({ color: GROUND, gradientMap: gradient });
  const ground = new Mesh(groundGeo, groundMat);
  ground.rotation.x = -Math.PI / 2;
  scene.add(ground);
  disposables.push(groundGeo, groundMat);

  // ── Detalle de suelo: manchas de hierba, sendero y pasto ──────────────
  const groundDetail = buildGroundDetail(gradient);
  scene.add(groundDetail.group);
  disposables.push(...groundDetail.disposables);

  // ── Colinas / montañas: removidas (a pedido, para despejar el museo) ──

  // ── Árboles low-poly (tronco + copa) con InstancedMesh ────────────────
  const trees = buildTrees(worldRadius, gradient);
  scene.add(trees.group);
  disposables.push(...trees.disposables);

  // ── Mini-aldea (casas procedurales toon) ──────────────────────────────
  const village = buildVillage(gradient);
  scene.add(village.group);
  disposables.push(...village.disposables);

  // ── Centro Pokémon: removido ──────────────────────────────────────────
  // Tapaba la entrada del museo entre el spawn y la avenida (quedaba feo).
  // buildPokemonCenter() queda definido por si se quiere reubicar más adelante.

  // ── Poké Mart ─────────────────────────────────────────────────────────
  const pokeMart = buildPokeMart(gradient);
  scene.add(pokeMart.group);
  disposables.push(...pokeMart.disposables);

  // ── Gym ───────────────────────────────────────────────────────────────
  const gym = buildGym(gradient);
  scene.add(gym.group);
  disposables.push(...gym.disposables);

  // ── Decoraciones Pokémon (Pokéballs + señal bienvenida) ───────────────
  const decorations = buildPokemonDecorations(gradient);
  scene.add(decorations.group);
  disposables.push(...decorations.disposables);

  // ── Chimeneas en casas + faroles en la plaza ──────────────────────────
  const props = buildVillageProps(gradient);
  scene.add(props.group);
  disposables.push(...props.disposables);

  // ── Museos A-D al norte: corredores paralelos por generación ─────────
  const museum  = buildMuseum(gradient, MUSEUM_X_OFFSETS[0], museumPairs[0], 'A', 0x3a7a3a);
  const museum2 = buildMuseum(gradient, MUSEUM_X_OFFSETS[1], museumPairs[1], 'B', 0x2a4a8a);
  const museum3 = buildMuseum(gradient, MUSEUM_X_OFFSETS[2], museumPairs[2], 'C', 0x8a2a2a);
  const museum4 = buildMuseum(gradient, MUSEUM_X_OFFSETS[3], museumPairs[3], 'D', 0x6a2a8a);
  for (const m of [museum, museum2, museum3, museum4]) {
    scene.add(m.group);
    disposables.push(...m.disposables);
  }

  // ── Partículas flotantes doradas ──────────────────────────────────────
  const particles = buildParticles();
  scene.add(particles.points);
  disposables.push(particles.geometry, particles.material);

  const update = (elapsed: number) => {
    // Partículas doradas
    particles.points.rotation.y = elapsed * 0.02;
    const y = particles.basePositions;
    const arr = particles.geometry.attributes['position'].array as Float32Array;
    for (let i = 0; i < arr.length; i += 3) {
      arr[i + 1] = y[i + 1] + Math.sin(elapsed * 0.6 + i) * 1.2;
    }
    particles.geometry.attributes['position'].needsUpdate = true;

    // Nubes: deriva lenta en X y leve oscilación en Y
    for (let c = 0; c < clouds.group.children.length; c++) {
      const cloud = clouds.group.children[c];
      cloud.position.x = (cloud.userData['ox'] + elapsed * clouds.speeds[c]) % 280 - 140;
      cloud.position.y = cloud.userData['oy'] + Math.sin(elapsed * 0.15 + c) * 1.5;
    }
  };

  const dispose = () => {
    for (const d of disposables) {
      d.dispose();
    }
    scene.clear();
  };

  const obstacles = [...village.obstacles, pokeMart.obstacle, gym.obstacle];
  const trainerSpots = buildTrainerSpots();
  // El entrenador-guía se planta unos metros al sur del arco, mirando al jugador
  // que llega desde el spawn (heading 0 = mira hacia +z).
  const museumEntrances: MuseumEntrance[] = MUSEUM_X_OFFSETS.map((ox, genIndex) => ({
    x: ox,
    z: MUSEUM_Z_START + 6,
    genIndex,
  }));
  return {
    scene,
    worldRadius,
    obstacles,
    trainerSpots,
    exhibitSpots:  museum.exhibitSpots,
    exhibitSpots2: museum2.exhibitSpots,
    exhibitSpots3: museum3.exhibitSpots,
    exhibitSpots4: museum4.exhibitSpots,
    museumEntrances,
    update,
    dispose,
  };
}

interface HouseSpec {
  pos: [number, number];
  size: [number, number, number];
  wallColor: number;
  roofColor: number;
  facing: number;
}

// Casas normales de Pallet Town, desplazadas al sur y flancos para dejar
// el norte libre para el Lab, Centro y demás landmarks.
const HOUSE_SPECS: HouseSpec[] = [
  { pos: [ 28,  18], size: [5, 4, 5], wallColor: 0xf3e6c8, roofColor: 0xb5533f, facing: -Math.PI / 2 },
  { pos: [-28,  18], size: [5, 4, 5], wallColor: 0xe8d3a8, roofColor: 0x4f6d8f, facing:  Math.PI / 2 },
  { pos: [ 36,   2], size: [4, 3.5, 4], wallColor: 0xeadbc0, roofColor: 0x7a8a5a, facing: -Math.PI / 2 },
  { pos: [-36,   2], size: [4, 3.5, 4], wallColor: 0xd9b48a, roofColor: 0xa05a7a, facing:  Math.PI / 2 },
  { pos: [ 16,  36], size: [5, 4, 5], wallColor: 0xf3e6c8, roofColor: 0x4f6d8f, facing: Math.PI },
  { pos: [-16,  36], size: [5, 4, 5], wallColor: 0xe8d3a8, roofColor: 0xb5533f, facing: Math.PI },
  { pos: [  0,  44], size: [6, 4.5, 6], wallColor: 0xeadbc0, roofColor: 0x7a8a5a, facing: Math.PI },
];

/**
 * Casas de Pallet Town basadas en HOUSE_SPECS[]. Cada spec define posición,
 * tamaño, colores y orientación — sin hardcodes por índice.
 */
function buildVillage(gradient: DataTexture): {
  group: Group;
  disposables: { dispose: () => void }[];
  obstacles: Obstacle[];
} {
  const group = new Group();
  const obstacles: Obstacle[] = [];

  const bodyGeo = new BoxGeometry(1, 1, 1);
  const roofGeo = new ConeGeometry(0.92, 0.7, 4);
  const doorGeo = new BoxGeometry(0.28, 0.5, 0.06);
  const doorMat = new MeshToonMaterial({ color: 0x5a3a22, gradientMap: gradient });

  const wallMats = HOUSE_SPECS.map(
    (s) => new MeshToonMaterial({ color: s.wallColor, gradientMap: gradient }),
  );
  const roofMats = HOUSE_SPECS.map(
    (s) => new MeshToonMaterial({ color: s.roofColor, gradientMap: gradient }),
  );

  for (let i = 0; i < HOUSE_SPECS.length; i++) {
    const { pos, size, facing } = HOUSE_SPECS[i];
    const [x, z] = pos;
    const [w, h, d] = size;

    const house = new Group();
    house.position.set(x, 0, z);
    house.rotation.y = facing;

    const body = new Mesh(bodyGeo, wallMats[i]);
    body.scale.set(w, h, d);
    body.position.y = h / 2;
    house.add(body);

    const roof = new Mesh(roofGeo, roofMats[i]);
    roof.scale.set(w * 1.05, (Math.max(w, d) * 0.5) / 0.7, d * 1.05);
    roof.position.y = h + (Math.max(w, d) * 0.5) / 2;
    roof.rotation.y = Math.PI / 4;
    house.add(roof);

    const door = new Mesh(doorGeo, doorMat);
    door.scale.set(1, h / 3.5, 1);
    door.position.set(0, (0.5 * h) / 3.5, d / 2 + 0.04);
    house.add(door);

    group.add(house);
    obstacles.push({ x, z, radius: Math.hypot(w, d) / 2 + 0.5 });
  }

  return {
    group,
    disposables: [bodyGeo, roofGeo, doorGeo, doorMat, ...wallMats, ...roofMats],
    obstacles,
  };
}

function buildTrees(worldRadius: number, gradient: DataTexture): {
  group: Group;
  disposables: { dispose: () => void }[];
} {
  const count = 95;
  const trunkGeo = new CylinderGeometry(0.5, 0.7, 3, 6);
  const trunkMat = new MeshToonMaterial({ color: 0x9a6a44, gradientMap: gradient });
  const foliageGeo = new ConeGeometry(2.4, 5, 7);
  const foliageMat = new MeshToonMaterial({ color: 0x4fa055, gradientMap: gradient });

  const trunks = new InstancedMesh(trunkGeo, trunkMat, count);
  const foliage = new InstancedMesh(foliageGeo, foliageMat, count);

  const m = new Matrix4();
  const pos = new Vector3();
  const quat = new Quaternion();
  const scl = new Vector3();

  for (let i = 0; i < count; i++) {
    // Anillo entre ~20 y worldRadius para dejar libre el centro.
    // Re-rolea si cae en el corredor del museo (lo queremos despejado).
    // Campo de árboles acotado (no se dispersa aunque el mundo sea enorme por
    // el museo): mantiene la densidad alrededor del pueblo.
    const fieldR = Math.min(worldRadius, 150);
    let angle = 0, dist = 0, x = 0, z = 0;
    for (let tries = 0; tries < 12; tries++) {
      angle = Math.random() * Math.PI * 2;
      dist = 60 + Math.random() * (fieldR - 62);
      x = Math.cos(angle) * dist;
      z = Math.sin(angle) * dist;
      if (!inMuseumArea(x, z)) break;
    }
    const s = 0.8 + Math.random() * 0.9;

    scl.set(s, s, s);
    quat.identity();

    pos.set(x, (3 * s) / 2, z);
    m.compose(pos, quat, scl);
    trunks.setMatrixAt(i, m);

    pos.set(x, 3 * s + (5 * s) / 2 - 0.6, z);
    m.compose(pos, quat, scl);
    foliage.setMatrixAt(i, m);
  }
  trunks.instanceMatrix.needsUpdate = true;
  foliage.instanceMatrix.needsUpdate = true;

  const group = new Group();
  group.add(trunks, foliage);

  return {
    group,
    disposables: [trunkGeo, trunkMat, foliageGeo, foliageMat],
  };
}

export function buildParticles(): {
  points: Points;
  geometry: BufferGeometry;
  material: PointsMaterial;
  basePositions: Float32Array;
} {
  const count = 260;
  const positions = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) {
    positions[i * 3] = (Math.random() - 0.5) * 160;
    positions[i * 3 + 1] = 2 + Math.random() * 30;
    positions[i * 3 + 2] = (Math.random() - 0.5) * 160;
  }
  const basePositions = positions.slice();

  const material = new PointsMaterial({
    color: 0xffe89a,
    size: 0.5,
    transparent: true,
    opacity: 0.8,
    depthWrite: false,
  });

  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new BufferAttribute(positions, 3));

  const points = new Points(geometry, material);
  return { points, geometry, material, basePositions };
}

/**
 * Decoraciones temáticas Pokémon: Pokéballs en pedestales y señal de bienvenida.
 * No genera obstáculos (props decorativos atravesables).
 */
function buildPokemonDecorations(gradient: DataTexture): {
  group: Group;
  disposables: { dispose: () => void }[];
} {
  const group = new Group();

  const grayMat    = new MeshToonMaterial({ color: 0x999999, gradientMap: gradient });
  const redMat     = new MeshToonMaterial({ color: 0xdd2222, gradientMap: gradient });
  const whiteMat   = new MeshToonMaterial({ color: 0xf8f8f8, gradientMap: gradient });
  const blackMat   = new MeshToonMaterial({ color: 0x111111, gradientMap: gradient });
  const woodMat    = new MeshToonMaterial({ color: 0xc8a06a, gradientMap: gradient });
  const signBgMat  = new MeshToonMaterial({ color: 0x3a7a3a, gradientMap: gradient });
  const signLineMat = new MeshToonMaterial({ color: 0xf8f8e0, gradientMap: gradient });

  // Geometrías compartidas para las Pokéballs
  const pedestalGeo   = new CylinderGeometry(0.6, 0.8, 1, 8);
  const ballTopGeo    = new BoxGeometry(1.2, 0.6, 1.2);   // mitad superior roja
  const ballBotGeo    = new BoxGeometry(1.2, 0.6, 1.2);   // mitad inferior blanca
  const bandGeo       = new BoxGeometry(1.22, 0.18, 1.22);
  const buttonGeo     = new BoxGeometry(0.28, 0.28, 0.28);

  // Pokéball izquierda [-6, -4]  y  derecha [6, -4]
  for (const [bx, bz] of [[-6, -4], [6, -4]] as [number, number][]) {
    const ball = new Group();
    ball.position.set(bx, 0, bz);

    const pedestal = new Mesh(pedestalGeo, grayMat);
    pedestal.position.y = 0.5;
    ball.add(pedestal);

    const top = new Mesh(ballTopGeo, redMat);
    top.position.y = 1.3;
    ball.add(top);

    const bot = new Mesh(ballBotGeo, whiteMat);
    bot.position.y = 0.7;  // justo debajo de la mitad
    ball.add(bot);

    const band = new Mesh(bandGeo, blackMat);
    band.position.y = 1.0;
    ball.add(band);

    const button = new Mesh(buttonGeo, whiteMat);
    button.position.set(0, 1.0, 0.63);
    ball.add(button);

    group.add(ball);
  }

  // Señal "Bienvenido a Pallet Town" en la entrada sur [0, 14]
  const sign = new Group();
  sign.position.set(0, 0, 14);

  const postGeo = new CylinderGeometry(0.18, 0.22, 3.5, 6);
  const postL = new Mesh(postGeo, woodMat);
  postL.position.set(-3, 1.75, 0);
  sign.add(postL);

  const postR = new Mesh(postGeo, woodMat);
  postR.position.set(3, 1.75, 0);
  sign.add(postR);

  const boardGeo = new BoxGeometry(7, 1.8, 0.2);
  const board = new Mesh(boardGeo, woodMat);
  board.position.y = 3.8;
  sign.add(board);

  // Franja verde con líneas blancas simulando texto
  const textBgGeo = new BoxGeometry(5.8, 0.9, 0.22);
  const textBg = new Mesh(textBgGeo, signBgMat);
  textBg.position.set(0, 3.8, 0);
  sign.add(textBg);

  // Tres líneas horizontales blancas para simular letras
  const lineGeo = new BoxGeometry(4.5, 0.12, 0.23);
  for (const ly of [4.1, 3.8, 3.5]) {
    const line = new Mesh(lineGeo, signLineMat);
    line.position.set(0, ly, 0);
    sign.add(line);
  }

  group.add(sign);

  return {
    group,
    disposables: [pedestalGeo, ballTopGeo, ballBotGeo, bandGeo, buttonGeo,
                  postGeo, boardGeo, textBgGeo, lineGeo,
                  grayMat, redMat, whiteMat, blackMat, woodMat, signBgMat, signLineMat],
  };
}

/**
 * Devuelve posiciones fijas donde criaturas deambulan como "NPC trainers".
 * No genera geometría — world-engine las usa para anclar criaturas existentes.
 */
function buildTrainerSpots(): TrainerSpot[] {
  return [
    { x:  10, z:  -2, creatureType: 'pikachu',    wanderRadius: 4 },
    { x:  -9, z:   6, creatureType: 'bulbasaur',  wanderRadius: 3 },
    { x:   0, z:  10, creatureType: 'bird',        wanderRadius: 5 },
    { x:  14, z:  22, creatureType: 'squirtle',   wanderRadius: 4 },
    { x: -14, z:  22, creatureType: 'charmander', wanderRadius: 4 },
  ];
}

/**
 * Bóveda celeste invertida con gradiente de color: cénit azul profundo →
 * horizonte azul claro. MeshBasicMaterial (no toon — es el entorno, no un objeto).
 */
export function buildSkydome(): { mesh: Mesh; geo: SphereGeometry; mat: MeshBasicMaterial } {
  const geo = new SphereGeometry(500, 16, 12);

  // Colorear vértices: arriba = SKY_TOP, abajo = SKY (horizonte)
  const topColor    = new Color(SKY_TOP);
  const horizColor  = new Color(SKY);
  const colors = new Float32Array(geo.attributes['position'].count * 3);
  const pos = geo.attributes['position'].array as Float32Array;
  for (let i = 0; i < geo.attributes['position'].count; i++) {
    const y = pos[i * 3 + 1];           // altura del vértice
    const t = Math.max(0, y / 500);     // 0 en horizonte, 1 en cénit
    const c = horizColor.clone().lerp(topColor, t * t);
    colors[i * 3]     = c.r;
    colors[i * 3 + 1] = c.g;
    colors[i * 3 + 2] = c.b;
  }
  geo.setAttribute('color', new BufferAttribute(colors, 3));

  const mat = new MeshBasicMaterial({ vertexColors: true, side: BackSide });
  const mesh = new Mesh(geo, mat);
  return { mesh, geo, mat };
}

/**
 * Nubes low-poly: grupos de boxes blancos a distintas alturas, que derivan
 * lentamente en X. Cada nube expone userData.ox (posición X de origen) para
 * calcular su posición en el update del loop principal.
 */
export function buildClouds(gradient: DataTexture): {
  group: Group;
  disposables: { dispose: () => void }[];
  speeds: number[];
} {
  const group = new Group();
  const speeds: number[] = [];

  const cloudMat = new MeshToonMaterial({ color: 0xf0f8ff, gradientMap: gradient });
  const puffGeos: SphereGeometry[] = [
    new SphereGeometry(5, 5, 4),
    new SphereGeometry(7, 5, 4),
    new SphereGeometry(4, 5, 4),
  ];

  // 10 nubes distribuidas aleatoriamente en altura y posición
  const rng = (s: number) => (Math.sin(s * 127.1 + 311.7) * 43758.5) % 1;
  for (let i = 0; i < 10; i++) {
    const cloud = new Group();
    const ox = (rng(i * 3)     - 0.5) * 260;
    const oy = 32 + rng(i * 3 + 1) * 22;
    const oz = (rng(i * 3 + 2) - 0.5) * 260;

    cloud.position.set(ox, oy, oz);
    cloud.userData['ox'] = ox;
    cloud.userData['oy'] = oy;

    // 3–5 puffs por nube con pequeñas variaciones de posición y escala
    const puffCount = 3 + (i % 3);
    for (let p = 0; p < puffCount; p++) {
      const geo = puffGeos[p % puffGeos.length];
      const puff = new Mesh(geo, cloudMat);
      puff.position.set(
        (rng(i * 10 + p) - 0.5) * 14,
        (rng(i * 10 + p + 1) - 0.5) * 3,
        (rng(i * 10 + p + 2) - 0.5) * 6,
      );
      const s = 0.7 + rng(i * 10 + p + 3) * 0.6;
      puff.scale.setScalar(s);
      cloud.add(puff);
    }

    group.add(cloud);
    speeds.push(2 + rng(i * 7) * 3); // unidades/segundo de deriva en X
  }

  return {
    group,
    disposables: [...puffGeos, cloudMat],
    speeds,
  };
}

/**
 * Gym: sala de batallas con cuerpo gris-piedra, techo a dos aguas, columnas
 * y badge dorado en la fachada. Posición [-24, -12] (flanco oeste).
 */
function buildGym(gradient: DataTexture): {
  group: Group;
  disposables: { dispose: () => void }[];
  obstacle: Obstacle;
} {
  const GX = -24, GZ = -12;
  const group = new Group();
  group.position.set(GX, 0, GZ);
  group.rotation.y = Math.PI / 2; // fachada mirando al este (hacia la plaza)

  const stoneMat   = new MeshToonMaterial({ color: 0x8888a0, gradientMap: gradient });
  const roofMat    = new MeshToonMaterial({ color: 0x556677, gradientMap: gradient });
  const colMat     = new MeshToonMaterial({ color: 0xaaaaab, gradientMap: gradient });
  const badgeMat   = new MeshToonMaterial({ color: 0xffcc00, gradientMap: gradient });
  const doorMat    = new MeshToonMaterial({ color: 0x5a3a22, gradientMap: gradient });

  // Cuerpo principal
  const bodyGeo = new BoxGeometry(11, 7, 11);
  const body = new Mesh(bodyGeo, stoneMat);
  body.position.y = 3.5;
  group.add(body);

  // Techo a dos aguas: dos planos inclinados formando ^
  const roofPanelGeo = new BoxGeometry(12, 0.4, 6.5);
  const roofL = new Mesh(roofPanelGeo, roofMat);
  roofL.position.set(-3, 7.8, 0);
  roofL.rotation.z = 0.45;
  group.add(roofL);

  const roofR = new Mesh(roofPanelGeo, roofMat);
  roofR.position.set(3, 7.8, 0);
  roofR.rotation.z = -0.45;
  group.add(roofR);

  // Cumbrera
  const ridgeGeo = new BoxGeometry(0.6, 0.6, 12.5);
  const ridge = new Mesh(ridgeGeo, roofMat);
  ridge.position.y = 9.4;
  group.add(ridge);

  // Cuatro columnas en las esquinas frontales
  const colGeo = new CylinderGeometry(0.4, 0.5, 7, 8);
  const colPositions: [number, number][] = [[-4, 4.5], [-4, -4.5], [4, 4.5], [4, -4.5]];
  for (const [cx, cz] of colPositions) {
    const col = new Mesh(colGeo, colMat);
    col.position.set(cx, 3.5, cz);
    group.add(col);
  }

  // Badge en fachada: estrella de 4 puntas (dos cajas en cruz dorada)
  const badgePartGeo = new BoxGeometry(0.5, 2.2, 0.12);
  const badgeCenterGeo = new BoxGeometry(2.2, 0.5, 0.12);
  const badgeV = new Mesh(badgePartGeo, badgeMat);
  badgeV.position.set(0, 4.5, 5.57);
  group.add(badgeV);
  const badgeCenter = new Mesh(badgeCenterGeo, badgeMat);
  badgeCenter.position.set(0, 4.5, 5.57);
  group.add(badgeCenter);

  // Puerta doble
  const doorGeo = new BoxGeometry(1.4, 4, 0.12);
  const doorL = new Mesh(doorGeo, doorMat);
  doorL.position.set(-0.75, 2, 5.57);
  group.add(doorL);

  const doorR = new Mesh(doorGeo, doorMat);
  doorR.position.set(0.75, 2, 5.57);
  group.add(doorR);

  return {
    group,
    disposables: [bodyGeo, roofPanelGeo, ridgeGeo, colGeo,
                  badgePartGeo, badgeCenterGeo, doorGeo,
                  stoneMat, roofMat, colMat, badgeMat, doorMat],
    obstacle: { x: GX, z: GZ, radius: 8 },
  };
}

/**
 * Poké Mart: tienda azul-blanca con toldo rojo, puerta y ventana frontal.
 * Posición fija en [22, -10] (flanco este de la plaza).
 */
function buildPokeMart(gradient: DataTexture): {
  group: Group;
  disposables: { dispose: () => void }[];
  obstacle: Obstacle;
} {
  const MX = 22, MZ = -10;
  const group = new Group();
  group.position.set(MX, 0, MZ);
  group.rotation.y = -Math.PI / 2; // fachada mirando al oeste (hacia la plaza)

  const wallMat  = new MeshToonMaterial({ color: 0xf0f0f8, gradientMap: gradient });
  const roofMat  = new MeshToonMaterial({ color: 0x2244aa, gradientMap: gradient });
  const awningMat = new MeshToonMaterial({ color: 0xdd2222, gradientMap: gradient });
  const glassMat = new MeshToonMaterial({ color: 0x88ccff, gradientMap: gradient, transparent: true, opacity: 0.7 });
  const signMat  = new MeshToonMaterial({ color: 0x1133aa, gradientMap: gradient });
  const signTextMat = new MeshToonMaterial({ color: 0xffffff, gradientMap: gradient });

  // Cuerpo
  const bodyGeo = new BoxGeometry(7, 5, 7);
  const body = new Mesh(bodyGeo, wallMat);
  body.position.y = 2.5;
  group.add(body);

  // Techo plano azul
  const roofGeo = new BoxGeometry(8, 0.5, 8);
  const roof = new Mesh(roofGeo, roofMat);
  roof.position.y = 5.25;
  group.add(roof);

  // Toldo rojo inclinado sobre la entrada
  const awningGeo = new BoxGeometry(4, 0.15, 2);
  const awning = new Mesh(awningGeo, awningMat);
  awning.position.set(0, 4, 3.8);
  awning.rotation.x = -0.3;
  group.add(awning);

  // Letrero "POKÉ MART" — barra azul + línea blanca simulando texto
  const signBgGeo = new BoxGeometry(4, 1, 0.15);
  const signBg = new Mesh(signBgGeo, signMat);
  signBg.position.set(0, 4.8, 3.58);
  group.add(signBg);

  const signLineGeo = new BoxGeometry(3, 0.2, 0.16);
  const signLine = new Mesh(signLineGeo, signTextMat);
  signLine.position.set(0, 4.8, 3.59);
  group.add(signLine);

  // Puerta central
  const doorGeo = new BoxGeometry(1.8, 3.2, 0.1);
  const door = new Mesh(doorGeo, glassMat);
  door.position.set(0, 1.6, 3.55);
  group.add(door);

  // Ventana lateral derecha
  const winGeo = new BoxGeometry(1.8, 1.8, 0.1);
  const win = new Mesh(winGeo, glassMat);
  win.position.set(2.5, 2.5, 3.55);
  group.add(win);

  return {
    group,
    disposables: [bodyGeo, roofGeo, awningGeo, signBgGeo, signLineGeo,
                  doorGeo, winGeo,
                  wallMat, roofMat, awningMat, glassMat, signMat, signTextMat],
    obstacle: { x: MX, z: MZ, radius: 5.5 },
  };
}

/**
 * Centro Pokémon: cuerpo blanco + techo en cruz rojo + cúpula + ventanas + puerta.
 * Posición fija en [0, -22] (norte de la plaza).
 */
function buildPokemonCenter(gradient: DataTexture): {
  group: Group;
  disposables: { dispose: () => void }[];
  obstacle: Obstacle;
} {
  const CX = 0, CZ = -22;
  const group = new Group();
  group.position.set(CX, 0, CZ);

  const wallMat  = new MeshToonMaterial({ color: 0xf8f8f8, gradientMap: gradient });
  const roofMat  = new MeshToonMaterial({ color: 0xe03030, gradientMap: gradient });
  const domeMat  = new MeshToonMaterial({ color: 0xd02020, gradientMap: gradient });
  const glassMat = new MeshToonMaterial({ color: 0x88ccff, gradientMap: gradient, transparent: true, opacity: 0.7 });
  const signMat  = new MeshToonMaterial({ color: 0xe03030, gradientMap: gradient });

  // Cuerpo principal
  const bodyGeo = new BoxGeometry(14, 5, 10);
  const body = new Mesh(bodyGeo, wallMat);
  body.position.y = 2.5;
  group.add(body);

  // Techo en cruz: barra horizontal + barra vertical
  const roofHGeo = new BoxGeometry(16, 1, 5);
  const roofH = new Mesh(roofHGeo, roofMat);
  roofH.position.y = 5.5;
  group.add(roofH);

  const roofVGeo = new BoxGeometry(5, 1, 12);
  const roofV = new Mesh(roofVGeo, roofMat);
  roofV.position.y = 5.5;
  group.add(roofV);

  // Aleros de la cruz (cuatro extremos triangulares simulados con boxes inclinados)
  const eaveGeo = new BoxGeometry(3, 0.4, 5);
  const eaveL = new Mesh(eaveGeo, roofMat);
  eaveL.position.set(-8.5, 5, 0);
  eaveL.rotation.z = 0.25;
  group.add(eaveL);

  const eaveR = new Mesh(eaveGeo, roofMat);
  eaveR.position.set(8.5, 5, 0);
  eaveR.rotation.z = -0.25;
  group.add(eaveR);

  // Cúpula central encima del cruce de la cruz
  const domeGeo = new BoxGeometry(3, 2, 3); // caja que simula cúpula low-poly
  const dome = new Mesh(domeGeo, domeMat);
  dome.position.y = 7;
  group.add(dome);

  // Cruz símbolo en la fachada (2 boxes rojos formando +)
  const crossHGeo = new BoxGeometry(2.5, 0.6, 0.15);
  const crossH = new Mesh(crossHGeo, signMat);
  crossH.position.set(0, 3.5, 5.08);
  group.add(crossH);

  const crossVGeo = new BoxGeometry(0.6, 2.5, 0.15);
  const crossV = new Mesh(crossVGeo, signMat);
  crossV.position.set(0, 3.5, 5.08);
  group.add(crossV);

  // Ventanas frontales (izquierda y derecha de la puerta)
  const winGeo = new BoxGeometry(2, 1.8, 0.1);
  const winL = new Mesh(winGeo, glassMat);
  winL.position.set(-4, 2.5, 5.05);
  group.add(winL);

  const winR = new Mesh(winGeo, glassMat);
  winR.position.set(4, 2.5, 5.05);
  group.add(winR);

  // Puerta central
  const doorGeo = new BoxGeometry(2.5, 3.5, 0.1);
  const door = new Mesh(doorGeo, glassMat);
  door.position.set(0, 1.75, 5.05);
  group.add(door);

  return {
    group,
    disposables: [bodyGeo, roofHGeo, roofVGeo, eaveGeo, domeGeo,
                  crossHGeo, crossVGeo, winGeo, doorGeo,
                  wallMat, roofMat, domeMat, glassMat, signMat],
    obstacle: { x: CX, z: CZ, radius: 9 },
  };
}

/**
 * Detalle de suelo: sendero de tierra entre edificios, manchas de hierba
 * oscura/clara y tufos de pasto (InstancedMesh de boxes delgados).
 */
function buildGroundDetail(gradient: DataTexture): {
  group: Group;
  disposables: { dispose: () => void }[];
} {
  const group = new Group();

  // ── Sendero de tierra (del spawn al Centro Pokémon) ───────────────────
  // polygonOffset empuja estas capas planas "sobre" el suelo de forma
  // determinista → evita el z-fighting (rayas feas) entre superficies coplanares.
  const pathMat  = new MeshToonMaterial({ color: 0xc8a86a, gradientMap: gradient, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 });
  const pathMat2 = new MeshToonMaterial({ color: 0xb89858, gradientMap: gradient, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 });

  // Segmentos del sendero principal (eje Z, del sur al Centro)
  const pathSegments: [number, number, number, number][] = [
    // [x, z, ancho, largo]
    [ 0,  18, 6, 14],  // delante del spawn → plaza
    [ 0,   0, 6, 12],  // plaza central
    [ 0, -12, 5, 10],  // hacia el Centro
    // ramales laterales
    [ 11, -10, 10, 4],  // hacia el Mart (este)
    [-12, -10, 10, 4],  // hacia el Gym (oeste)
  ];

  const pathGeo = new BoxGeometry(1, 0.02, 1);
  for (const [px, pz, pw, pl] of pathSegments) {
    const seg = new Mesh(pathGeo, pathMat);
    seg.scale.set(pw, 1, pl);
    seg.position.set(px, 0.01, pz);
    group.add(seg);

    // Bordes más oscuros (2 tiras finas a los lados)
    for (const side of [-1, 1]) {
      const edge = new Mesh(pathGeo, pathMat2);
      edge.scale.set(0.8, 1, pl);
      edge.position.set(px + side * (pw / 2 + 0.3), 0.015, pz);
      group.add(edge);
    }
  }

  // ── Manchas de hierba (planos de colores variados sobre el suelo) ─────
  const grassColors = [0x7aba52, 0x6aaa42, 0x9acc60, 0x5a9a38, 0x88c250];
  // polygonOffset (sobre el suelo) + escalonado en altura (entre manchas) para
  // matar el z-fighting que dejaba franjas feas en el pasto.
  const grassMats = grassColors.map(c => new MeshToonMaterial({
    color: c, gradientMap: gradient,
    polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2,
  }));
  const patchGeo  = new BoxGeometry(1, 0.01, 1);

  const rng = (s: number) => Math.abs((Math.sin(s * 127.1 + 311.7) * 43758.5453) % 1);
  // Acumula las manchas por color y las pinta como InstancedMesh (1 draw call
  // por color en vez de 80) — mismo aspecto, mucho menos costo.
  const patchBuckets: Matrix4[][] = grassMats.map(() => []);
  const pm = new Matrix4(), pq = new Quaternion(), pp = new Vector3(), psc = new Vector3();
  const yAxis = new Vector3(0, 1, 0);
  for (let i = 0; i < 80; i++) {
    const angle = rng(i * 3) * Math.PI * 2;
    const dist  = 8 + rng(i * 3 + 1) * 90;
    const px = Math.cos(angle) * dist;
    const pz = Math.sin(angle) * dist;
    // No poner manchas encima del sendero central ni en el corredor del museo
    if (Math.abs(px) < 5 && pz > -20 && pz < 25) continue;
    if (inMuseumCorridor(px, pz)) continue;

    const sw = 4 + rng(i * 3 + 2) * 8;
    const sl = 3 + rng(i * 7) * 7;
    // Cada color tiene su propia capa Y fija → dos colores superpuestos
    // nunca comparten el mismo plano (z-fighting eliminado).
    pp.set(px, 0.02 + (i % grassMats.length) * 0.015, pz);
    pq.setFromAxisAngle(yAxis, rng(i * 5) * Math.PI);
    psc.set(sw, 1, sl);
    pm.compose(pp, pq, psc);
    patchBuckets[i % grassMats.length].push(pm.clone());
  }
  patchBuckets.forEach((mats, ci) => {
    if (!mats.length) return;
    const im = new InstancedMesh(patchGeo, grassMats[ci], mats.length);
    mats.forEach((mat, j) => im.setMatrixAt(j, mat));
    im.instanceMatrix.needsUpdate = true;
    group.add(im);
  });

  // ── Tufos de pasto (InstancedMesh de boxes verticales finos) ──────────
  const bladeCount = 350;
  const bladeGeo   = new BoxGeometry(0.18, 0.7, 0.08);
  const bladeMat   = new MeshToonMaterial({ color: 0x5aaa38, gradientMap: gradient });
  const blades     = new InstancedMesh(bladeGeo, bladeMat, bladeCount);

  const m    = new Matrix4();
  const pos  = new Vector3();
  const quat = new Quaternion();
  const scl  = new Vector3();

  for (let i = 0; i < bladeCount; i++) {
    const angle = rng(i * 11) * Math.PI * 2;
    const dist  = 6 + rng(i * 11 + 1) * 85;
    const bx    = Math.cos(angle) * dist;
    const bz    = Math.sin(angle) * dist;
    if (Math.abs(bx) < 4 && bz > -18 && bz < 22) { blades.setMatrixAt(i, new Matrix4()); continue; }
    if (inMuseumCorridor(bx, bz)) { blades.setMatrixAt(i, new Matrix4()); continue; }

    const s = 0.6 + rng(i * 11 + 2) * 0.8;
    pos.set(bx, 0.35 * s, bz);
    quat.identity();
    // leve inclinación aleatoria
    quat.setFromAxisAngle(new Vector3(0, 1, 0), rng(i * 11 + 3) * Math.PI);
    scl.set(s, s, s);
    m.compose(pos, quat, scl);
    blades.setMatrixAt(i, m);
  }
  blades.instanceMatrix.needsUpdate = true;
  group.add(blades);

  return {
    group,
    disposables: [pathGeo, patchGeo, bladeGeo, pathMat, pathMat2, bladeMat, ...grassMats],
  };
}

/**
 * Props de pueblo: chimeneas sobre cada casa de HOUSE_SPECS y faroles de luz
 * repartidos por la plaza. No generan obstáculos (objetos pequeños/altos).
 */
function buildVillageProps(gradient: DataTexture): {
  group: Group;
  disposables: { dispose: () => void }[];
} {
  const group = new Group();

  const chimneyMat  = new MeshToonMaterial({ color: 0x886655, gradientMap: gradient });
  const chimneyCapMat = new MeshToonMaterial({ color: 0x554433, gradientMap: gradient });
  const poleMatP    = new MeshToonMaterial({ color: 0x888898, gradientMap: gradient });
  const lampMat     = new MeshToonMaterial({ color: 0xffe8a0, gradientMap: gradient });

  const chimneyGeo    = new CylinderGeometry(0.3, 0.35, 1.8, 6);
  const chimneyCapGeo = new CylinderGeometry(0.55, 0.3, 0.4, 6);
  const poleGeo       = new CylinderGeometry(0.15, 0.18, 5.5, 6);
  const lampHeadGeo   = new BoxGeometry(0.8, 0.6, 0.8);
  const lampArmGeo    = new BoxGeometry(0.12, 0.12, 1.2);

  // Chimeneas: una por casa, desplazada hacia atrás del tejado
  for (const spec of HOUSE_SPECS) {
    const [hx, hz] = spec.pos;
    const [w, h, d] = spec.size;
    const roofTop = h + (Math.max(w, d) * 0.5) / 2;

    const chimney = new Group();
    chimney.position.set(hx, 0, hz);
    chimney.rotation.y = spec.facing;

    const body = new Mesh(chimneyGeo, chimneyMat);
    // desplazada lateralmente para evitar el centro del techo
    body.position.set(w * 0.25, roofTop + 0.9, -d * 0.2);
    chimney.add(body);

    const cap = new Mesh(chimneyCapGeo, chimneyCapMat);
    cap.position.set(w * 0.25, roofTop + 1.9, -d * 0.2);
    chimney.add(cap);

    group.add(chimney);
  }

  // Faroles: 6 posiciones alrededor de la plaza central
  const lampPositions: [number, number][] = [
    [ -8,  -6], [  8,  -6],
    [-10,   4], [ 10,   4],
    [ -7,  12], [  7,  12],
  ];

  for (const [lx, lz] of lampPositions) {
    const lamp = new Group();
    lamp.position.set(lx, 0, lz);

    const pole = new Mesh(poleGeo, poleMatP);
    pole.position.y = 2.75;
    lamp.add(pole);

    // Brazo horizontal en la cima
    const arm = new Mesh(lampArmGeo, poleMatP);
    arm.position.set(0, 5.6, -0.5);
    lamp.add(arm);

    // Cabezal luminoso
    const head = new Mesh(lampHeadGeo, lampMat);
    head.position.set(0, 5.6, -1.1);
    lamp.add(head);

    // Base del poste (cilindro ancho y bajo)
    const baseGeo = new CylinderGeometry(0.35, 0.45, 0.4, 6);
    const base = new Mesh(baseGeo, chimneyCapMat);
    base.position.y = 0.2;
    lamp.add(base);
    group.add(lamp);
  }

  return {
    group,
    disposables: [chimneyGeo, chimneyCapGeo, poleGeo, lampHeadGeo, lampArmGeo,
                  chimneyMat, chimneyCapMat, poleMatP, lampMat],
  };
}

/**
 * Avenida-museo al norte del pueblo: un camino largo de losas con pedestales
 * a ambos lados (estilo museo) donde el world-engine planta criaturas como
 * exhibición. Incluye arco de entrada con cartel "MUSEO", postes-cordón y
 * placas en cada pedestal. Devuelve los `exhibitSpots` (uno por pedestal).
 */
function buildMuseum(gradient: DataTexture, xOffset = 0, pairs = MUSEUM_PAIRS_FALLBACK, label = 'A', signColor = 0x3a7a3a): {
  group: Group;
  disposables: { dispose: () => void }[];
  exhibitSpots: ExhibitSpot[];
} {
  const group = new Group();
  group.position.x = xOffset;
  // El camino pavimentado (losas, cordón) se extiende MUSEUM_END_RUN más allá
  // del último pedestal para poder seguir caminando un tramo más.
  const museumZEnd = MUSEUM_FIRST_Z - (pairs - 1) * MUSEUM_ROW_GAP - 10 - MUSEUM_END_RUN;
  const length = MUSEUM_Z_START - museumZEnd;
  const midZ   = (MUSEUM_Z_START + museumZEnd) / 2;
  const exhibitSpots: ExhibitSpot[] = [];

  const tileMat   = new MeshToonMaterial({ color: 0xd8cdb4, gradientMap: gradient });
  const tileMat2  = new MeshToonMaterial({ color: 0xc2b698, gradientMap: gradient });
  const pedMat    = new MeshToonMaterial({ color: 0xe8e2d2, gradientMap: gradient });
  const pedCapMat = new MeshToonMaterial({ color: 0xbfb59a, gradientMap: gradient });
  const ropeMat   = new MeshToonMaterial({ color: 0xc9a227, gradientMap: gradient });
  const postMat   = new MeshToonMaterial({ color: 0x6b6b78, gradientMap: gradient });
  const archMat   = new MeshToonMaterial({ color: 0xf3e6c8, gradientMap: gradient });
  const signMat   = new MeshToonMaterial({ color: signColor, gradientMap: gradient });
  const signLineMat = new MeshToonMaterial({ color: 0xf8f8e0, gradientMap: gradient });
  const placardMat  = new MeshToonMaterial({ color: 0x2d4a6a, gradientMap: gradient });

  // Temporales para componer matrices de instancias.
  const m = new Matrix4();
  const q = new Quaternion();
  const p = new Vector3();
  const one = new Vector3(1, 1, 1);
  const setInst = (mesh: InstancedMesh, i: number, x: number, y: number, z: number, rot?: Euler) => {
    p.set(x, y, z);
    if (rot) q.setFromEuler(rot); else q.identity();
    m.compose(p, q, one);
    mesh.setMatrixAt(i, m);
  };

  // ── Camino pavimentado (una sola pieza) ───────────────────────────────
  const pathGeo = new BoxGeometry(MUSEUM_X_HALF * 2, 0.06, length);
  const path = new Mesh(pathGeo, tileMat);
  path.position.set(0, 0.03, midZ);
  group.add(path);

  // Losas alternadas (tablero) — InstancedMesh (un solo draw call)
  const tileGeo = new BoxGeometry(MUSEUM_X_HALF * 0.5, 0.07, 3);
  const tileSpots: [number, number][] = [];
  const tileRows = Math.floor(length / 3);
  for (let i = 0; i < tileRows; i++) {
    if (i % 2 === 0) continue;
    const tz = MUSEUM_Z_START - i * 3 - 1.5;
    for (const side of [-1, 1]) tileSpots.push([side * MUSEUM_X_HALF * 0.5, tz]);
  }
  const tiles = new InstancedMesh(tileGeo, tileMat2, tileSpots.length);
  tileSpots.forEach(([tx, tz], i) => setInst(tiles, i, tx, 0.04, tz));
  tiles.instanceMatrix.needsUpdate = true;
  group.add(tiles);

  // ── Arco de entrada con cartel "MUSEO" ────────────────────────────────
  const arch = new Group();
  arch.position.set(0, 0, MUSEUM_Z_START);
  const pillarGeo = new BoxGeometry(1.2, 7, 1.2);
  for (const side of [-1, 1]) {
    const pillar = new Mesh(pillarGeo, archMat);
    pillar.position.set(side * (MUSEUM_X_HALF + 1.5), 3.5, 0);
    arch.add(pillar);
  }
  const beamGeo = new BoxGeometry(MUSEUM_X_HALF * 2 + 5, 1.4, 1.4);
  const beam = new Mesh(beamGeo, archMat);
  beam.position.y = 7.2;
  arch.add(beam);
  // Cartel verde con líneas blancas (mismo lenguaje visual que las otras señales)
  const signBgGeo = new BoxGeometry(7, 1.6, 0.3);
  const signBg = new Mesh(signBgGeo, signMat);
  signBg.position.set(0, 7.2, 0.8);
  arch.add(signBg);
  const sLineGeo = new BoxGeometry(5, 0.22, 0.32);
  for (const ly of [7.55, 7.2, 6.85]) {
    const line = new Mesh(sLineGeo, signLineMat);
    line.position.set(0, ly, 0.82);
    arch.add(line);
  }
  group.add(arch);

  // ── Pedestales + caps + placas (InstancedMesh) + exhibitSpots ─────────
  const total = pairs * 2;
  const pedGeo    = new CylinderGeometry(1.1, 1.3, MUSEUM_PEDESTAL_TOP, 8);
  const pedCapGeo = new CylinderGeometry(1.3, 1.3, 0.18, 8);
  const placardGeo = new BoxGeometry(1.4, 0.7, 0.12);
  const peds     = new InstancedMesh(pedGeo, pedMat, total);
  const caps     = new InstancedMesh(pedCapGeo, pedCapMat, total);
  const placards = new InstancedMesh(placardGeo, placardMat, total);

  let k = 0;
  for (let i = 0; i < pairs; i++) {
    const zz = MUSEUM_FIRST_Z - i * MUSEUM_ROW_GAP;
    for (const side of [-1, 1] as const) {
      const px = side * MUSEUM_PEDESTAL_X;
      setInst(peds, k, px, MUSEUM_PEDESTAL_TOP / 2, zz);
      setInst(caps, k, px, MUSEUM_PEDESTAL_TOP + 0.09, zz);
      // Placa inclinada mirando al camino
      setInst(placards, k, px - side * 1.2, 0.9, zz,
        new Euler(-0.5, side < 0 ? Math.PI / 2 : -Math.PI / 2, 0));
      // facing: yaw para que la criatura mire al centro de la avenida
      const facing = side < 0 ? Math.PI / 2 : -Math.PI / 2;
      exhibitSpots.push({ x: px + xOffset, z: zz, facing, baseY: MUSEUM_PEDESTAL_TOP + 0.18 });
      k++;
    }
  }
  peds.instanceMatrix.needsUpdate = true;
  caps.instanceMatrix.needsUpdate = true;
  placards.instanceMatrix.needsUpdate = true;
  group.add(peds, caps, placards);

  // ── Postes-cordón dorados (InstancedMesh) ─────────────────────────────
  const postGeo = new CylinderGeometry(0.12, 0.14, 1.0, 6);
  const ropeGeo = new BoxGeometry(0.08, 0.08, 4);
  const ropeStep = 4;
  const postCount = Math.floor(length / ropeStep);
  const postSpots: [number, number][] = [];
  const ropeSpots: [number, number][] = [];
  for (let i = 0; i <= postCount; i++) {
    const pz = MUSEUM_Z_START - i * ropeStep;
    for (const side of [-1, 1]) {
      postSpots.push([side * (MUSEUM_X_HALF + 0.6), pz]);
      if (i < postCount) ropeSpots.push([side * (MUSEUM_X_HALF + 0.6), pz - ropeStep / 2]);
    }
  }
  const posts = new InstancedMesh(postGeo, postMat, postSpots.length);
  postSpots.forEach(([rx, rz], i) => setInst(posts, i, rx, 0.5, rz));
  posts.instanceMatrix.needsUpdate = true;
  const ropes = new InstancedMesh(ropeGeo, ropeMat, ropeSpots.length);
  ropeSpots.forEach(([rx, rz], i) => setInst(ropes, i, rx, 0.85, rz));
  ropes.instanceMatrix.needsUpdate = true;
  group.add(posts, ropes);

  return {
    group,
    disposables: [
      pathGeo, tileGeo, pillarGeo, beamGeo, signBgGeo, sLineGeo,
      pedGeo, pedCapGeo, placardGeo, postGeo, ropeGeo,
      tileMat, tileMat2, pedMat, pedCapMat, ropeMat, postMat, archMat,
      signMat, signLineMat, placardMat,
    ],
    exhibitSpots,
  };
}
