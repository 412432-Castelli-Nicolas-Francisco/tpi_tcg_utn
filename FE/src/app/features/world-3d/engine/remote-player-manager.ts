import {
  AnimationAction,
  AnimationClip,
  AnimationMixer,
  Color,
  CylinderGeometry,
  DataTexture,
  Group,
  Mesh,
  MeshToonMaterial,
  Scene,
  SphereGeometry,
  Vector3,
} from 'three';
import { loadGltf, modelUrl } from './asset-loader';
import { playerColor } from './player-color';
import { BubbleHandle, makeNameTag, makeSpeechBubble } from './bubble';

const TIMEOUT_MS = 6000;
const CHAR_HEIGHT = 4;
/** Tiempo sin movimiento para pasar de walking a idle (s). */
const IDLE_POSE_TIME = 0.53;

class RemotePlayerEntry {
  readonly body = new Group();
  readonly targetPos = new Vector3();
  targetHeading = 0;
  lastSeen = Date.now();

  private chatBubble?: BubbleHandle;
  private chatBubbleTimer = 0;
  private readonly label: BubbleHandle;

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
    this.label = makeNameTag(username, color);
    this.label.sprite.position.y = this.charHeight + 0.5 * s;
    this.body.add(this.label.sprite);

    scene.add(this.body);
  }

  /** Carga el GLB real y reemplaza el placeholder. */
  async loadModel(trainerModel: string): Promise<void> {
    try {
      const gltf = await loadGltf(modelUrl(trainerModel));
      const char = gltf.scene;

      // Escalar igual que el jugador local
      const { Box3, Vector3: V3 } = await import('three');
      const box = new Box3().setFromObject(char);
      const size = box.getSize(new V3());
      const scale = this.charHeight / (size.y || 1);
      char.scale.setScalar(scale);
      char.position.y = -box.min.y * scale;
      char.traverse(o => { o.castShadow = true; });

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
    this.chatBubble = makeSpeechBubble(text, { color });
    this.chatBubble.sprite.position.y = this.charHeight + 1.8 * this.entityScale;
    this.body.add(this.chatBubble.sprite);
    this.chatBubbleTimer = Math.max(4, text.length * 0.12);
  }

  private removeBubble(): void {
    if (!this.chatBubble) return;
    this.body.remove(this.chatBubble.sprite);
    this.chatBubble.dispose();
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
    this.label.dispose();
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
