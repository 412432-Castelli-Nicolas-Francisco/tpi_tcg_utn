import {
  AnimationAction,
  AnimationClip,
  AnimationMixer,
  CanvasTexture,
  Color,
  CylinderGeometry,
  DataTexture,
  Group,
  LinearFilter,
  Mesh,
  MeshToonMaterial,
  Object3D,
  Scene,
  SphereGeometry,
  Sprite,
  SpriteMaterial,
  Vector3,
} from 'three';
import { loadGltf, modelUrl } from './asset-loader';
import { playerColor } from './player-color';
import { applyTrainerTint, TRAINER_VARIANTS } from './player-controller';

function resolveVariant(key: string) {
  return TRAINER_VARIANTS.find(v => v.key === key) ?? TRAINER_VARIANTS[0];
}

const TIMEOUT_MS = 6000;
const CHAR_HEIGHT = 4;
/** Tiempo sin movimiento para pasar de walking a idle (s). */
const IDLE_POSE_TIME = 0.53;

function makeNameLabel(text: string, color: string): Sprite {
  const font = 48; const padX = 28; const padY = 16;
  const tmp = document.createElement('canvas').getContext('2d')!;
  tmp.font = `bold ${font}px system-ui, sans-serif`;
  const tw = tmp.measureText(text).width;
  const cv = document.createElement('canvas');
  cv.width = Math.ceil(tw + padX * 2); cv.height = font + padY * 2;
  const c = cv.getContext('2d')!;
  c.font = `bold ${font}px system-ui, sans-serif`;
  c.textBaseline = 'middle';
  const r = cv.height / 2;
  c.fillStyle = color + '44'; c.strokeStyle = color + 'cc'; c.lineWidth = 3;
  c.beginPath();
  c.moveTo(r, 0); c.arcTo(cv.width, 0, cv.width, cv.height, r);
  c.arcTo(cv.width, cv.height, 0, cv.height, r);
  c.arcTo(0, cv.height, 0, 0, r); c.arcTo(0, 0, cv.width, 0, r);
  c.closePath(); c.fill(); c.stroke();
  c.shadowColor = 'rgba(0,0,0,0.7)'; c.shadowBlur = 5;
  c.fillStyle = '#ffffff';
  c.fillText(text, padX, cv.height / 2 + 2);
  const tex = new CanvasTexture(cv); tex.minFilter = LinearFilter;
  const mat = new SpriteMaterial({ map: tex, transparent: true, depthTest: false });
  const s = new Sprite(mat);
  const h = 0.9; s.scale.set(h * (cv.width / cv.height), h, 1);
  s.renderOrder = 999;
  return s;
}

function makeChatBubbleSprite(text: string, color: string): Sprite {
  const font = 46; const padX = 26; const padY = 16; const maxW = 480;
  const tmp = document.createElement('canvas').getContext('2d')!;
  tmp.font = `bold ${font}px system-ui, sans-serif`;
  const rawW = tmp.measureText(text).width;
  const cv = document.createElement('canvas');
  cv.width = Math.ceil(Math.min(rawW, maxW) + padX * 2); cv.height = font + padY * 2;
  const c = cv.getContext('2d')!;
  c.font = `bold ${font}px system-ui, sans-serif`; c.textBaseline = 'middle';
  const r = cv.height / 2;
  c.fillStyle = color + '55'; c.strokeStyle = color + 'cc'; c.lineWidth = 3;
  c.beginPath();
  c.moveTo(r, 0); c.arcTo(cv.width, 0, cv.width, cv.height, r);
  c.arcTo(cv.width, cv.height, 0, cv.height, r);
  c.arcTo(0, cv.height, 0, 0, r); c.arcTo(0, 0, cv.width, 0, r);
  c.closePath(); c.fill(); c.stroke();
  c.shadowColor = 'rgba(0,0,0,0.7)'; c.shadowBlur = 6; c.fillStyle = '#ffffff';
  c.fillText(rawW > maxW ? text.slice(0, 28) + '…' : text, padX, cv.height / 2 + 2);
  const tex = new CanvasTexture(cv); tex.minFilter = LinearFilter;
  const mat = new SpriteMaterial({ map: tex, transparent: true, depthTest: false });
  const s = new Sprite(mat);
  const h = 1.05; s.scale.set(h * (cv.width / cv.height), h, 1);
  s.renderOrder = 1000;
  return s;
}

class RemotePlayerEntry {
  readonly body = new Group();
  readonly targetPos = new Vector3();
  targetHeading = 0;
  lastSeen = Date.now();

  private chatBubble?: Sprite;
  private chatBubbleTimer = 0;
  private readonly label: Sprite;
  private readonly labelMat: SpriteMaterial;

  // GLB animation
  private mixer?: AnimationMixer;
  private walkAction?: AnimationAction;
  private animSpeed = 0;
  private prevPos = new Vector3();

  // Placeholder geometry (visible mientras carga el GLB)
  private placeholder?: Group;
  private readonly placeholderDisposables: { dispose: () => void }[] = [];

  private readonly charHeight: number;

  constructor(
    private readonly scene: Scene,
    readonly username: string,
    private readonly gradient: DataTexture,
    private readonly entityScale: number,
  ) {
    this.charHeight = CHAR_HEIGHT * entityScale;
    const color = playerColor(username);

    // Placeholder: cilindro + esfera cel-shaded
    this.placeholder = new Group();
    const s = entityScale;
    const bGeo = new CylinderGeometry(0.4 * s, 0.4 * s, this.charHeight * 0.65, 8);
    const bMat = new MeshToonMaterial({ color: new Color(color), gradientMap: gradient });
    const bMesh = new Mesh(bGeo, bMat);
    bMesh.position.y = this.charHeight * 0.325;
    const hGeo = new SphereGeometry(0.42 * s, 8, 6);
    const hMat = new MeshToonMaterial({ color: new Color(color).multiplyScalar(0.78), gradientMap: gradient });
    const hMesh = new Mesh(hGeo, hMat);
    hMesh.position.y = this.charHeight * 0.82;
    this.placeholder.add(bMesh, hMesh);
    this.placeholderDisposables.push(bGeo, bMat, hGeo, hMat);
    this.body.add(this.placeholder);

    // Label de nombre
    this.label = makeNameLabel(username, color);
    this.label.position.y = this.charHeight + 0.5 * s;
    this.labelMat = this.label.material as SpriteMaterial;
    this.body.add(this.label);

    scene.add(this.body);
  }

  /** Carga el GLB real y reemplaza el placeholder. */
  async loadModel(trainerKey: string): Promise<void> {
    try {
      const variant = resolveVariant(trainerKey);
      const gltf = await loadGltf(modelUrl(variant.url));
      const char = gltf.scene;

      // Escalar igual que el jugador local
      const { Box3, Vector3: V3 } = await import('three');
      const box = new Box3().setFromObject(char);
      const size = box.getSize(new V3());
      const scale = this.charHeight / (size.y || 1);
      char.scale.setScalar(scale);
      char.position.y = -box.min.y * scale;
      char.traverse(o => { o.castShadow = true; });
      applyTrainerTint(char, variant.color);

      // Reemplazar placeholder
      if (this.placeholder) {
        this.body.remove(this.placeholder);
        for (const d of this.placeholderDisposables) d.dispose();
        this.placeholder = undefined;
      }
      this.body.add(char);

      // Animación Walking (misma lógica que PlayerController)
      this.mixer = new AnimationMixer(char);
      const clip = AnimationClip.findByName(gltf.animations, 'Walking') ?? gltf.animations[0];
      if (clip) {
        this.walkAction = this.mixer.clipAction(clip);
        this.walkAction.play();
        this.walkAction.time = IDLE_POSE_TIME;
        this.walkAction.timeScale = 0;
      }
    } catch {
      // El placeholder sigue visible si falla la carga
    }
  }

  showBubble(text: string): void {
    this.removeBubble();
    const color = playerColor(this.username);
    this.chatBubble = makeChatBubbleSprite(text, color);
    this.chatBubble.position.y = this.charHeight + 1.8 * this.entityScale;
    this.body.add(this.chatBubble);
    this.chatBubbleTimer = Math.max(4, text.length * 0.12);
  }

  private removeBubble(): void {
    if (!this.chatBubble) return;
    this.body.remove(this.chatBubble);
    (this.chatBubble.material as SpriteMaterial).map?.dispose();
    (this.chatBubble.material as SpriteMaterial).dispose();
    this.chatBubble = undefined;
    this.chatBubbleTimer = 0;
  }

  update(dt: number): void {
    const lerp = 1 - Math.pow(0.001, dt);
    this.body.position.lerp(this.targetPos, lerp);

    // Heading con wrap-around
    let dh = this.targetHeading - this.body.rotation.y;
    if (dh > Math.PI) dh -= Math.PI * 2;
    if (dh < -Math.PI) dh += Math.PI * 2;
    this.body.rotation.y += dh * lerp;

    // Detectar movimiento para animar walking/idle
    const moved = this.body.position.distanceTo(this.prevPos);
    this.prevPos.copy(this.body.position);
    const targetSpeed = moved > 0.02 * this.entityScale ? 1 : 0;
    this.animSpeed += (targetSpeed - this.animSpeed) * (1 - Math.pow(0.001, dt));
    if (this.walkAction) this.walkAction.timeScale = this.animSpeed;
    this.mixer?.update(dt);

    // Burbuja de chat
    if (this.chatBubble && this.chatBubbleTimer > 0) {
      this.chatBubbleTimer -= dt;
      if (this.chatBubbleTimer <= 0) this.removeBubble();
    }
  }

  dispose(): void {
    this.removeBubble();
    this.mixer?.stopAllAction();
    if (this.placeholder) {
      for (const d of this.placeholderDisposables) d.dispose();
    }
    this.labelMat.map?.dispose();
    this.labelMat.dispose();
    this.scene.remove(this.body);
  }
}

export class RemotePlayerManager {
  private readonly players = new Map<string, RemotePlayerEntry>();

  constructor(
    private readonly scene: Scene,
    private readonly gradient: DataTexture,
    private readonly entityScale: number,
    private readonly localUsername: string,
  ) {}

  updatePlayer(
    username: string,
    x: number, y: number, z: number,
    heading: number,
    trainerModel: string,
  ): void {
    if (username === this.localUsername) return;

    let entry = this.players.get(username);
    if (!entry) {
      entry = new RemotePlayerEntry(this.scene, username, this.gradient, this.entityScale);
      // Teleportar a posición inicial para evitar lerp desde (0,0,0)
      entry.body.position.set(x, y, z);
      entry.targetHeading = heading;
      entry.body.rotation.y = heading;
      this.players.set(username, entry);
      if (trainerModel) void entry.loadModel(trainerModel);
    }

    entry.targetPos.set(x, y, z);
    entry.targetHeading = heading;
    entry.lastSeen = Date.now();
  }

  showChatBubble(username: string, text: string): void {
    this.players.get(username)?.showBubble(text);
  }

  update(dt: number): void {
    const now = Date.now();
    for (const [username, entry] of this.players) {
      if (now - entry.lastSeen > TIMEOUT_MS) {
        entry.dispose();
        this.players.delete(username);
        continue;
      }
      entry.update(dt);
    }
  }

  dispose(): void {
    for (const entry of this.players.values()) entry.dispose();
    this.players.clear();
  }
}
