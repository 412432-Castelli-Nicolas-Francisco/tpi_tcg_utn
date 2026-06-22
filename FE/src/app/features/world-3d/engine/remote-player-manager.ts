import {
  CanvasTexture,
  Color,
  CylinderGeometry,
  DataTexture,
  Group,
  LinearFilter,
  Mesh,
  MeshToonMaterial,
  Scene,
  SphereGeometry,
  Sprite,
  SpriteMaterial,
  Vector3,
} from 'three';
import { playerColor } from './player-color';

/** Tiempo sin actualizaciones antes de eliminar el avatar remoto (ms). */
const TIMEOUT_MS = 6000;
/** Altura del avatar remoto en unidades del mundo. */
const AVATAR_HEIGHT = 3.6;

function makeLabel(text: string, color: string): Sprite {
  const font = 48;
  const padX = 28;
  const padY = 16;
  const tmp = document.createElement('canvas').getContext('2d')!;
  tmp.font = `bold ${font}px system-ui, sans-serif`;
  const tw = tmp.measureText(text).width;
  const canvas = document.createElement('canvas');
  canvas.width = Math.ceil(tw + padX * 2);
  canvas.height = font + padY * 2;
  const c = canvas.getContext('2d')!;
  c.font = `bold ${font}px system-ui, sans-serif`;
  c.textBaseline = 'middle';
  const r = canvas.height / 2;
  // Fondo redondeado con el color del jugador semitransparente
  c.fillStyle = color + '44';
  c.strokeStyle = color + 'cc';
  c.lineWidth = 3;
  c.beginPath();
  c.moveTo(r, 0);
  c.arcTo(canvas.width, 0, canvas.width, canvas.height, r);
  c.arcTo(canvas.width, canvas.height, 0, canvas.height, r);
  c.arcTo(0, canvas.height, 0, 0, r);
  c.arcTo(0, 0, canvas.width, 0, r);
  c.closePath();
  c.fill();
  c.stroke();
  c.shadowColor = 'rgba(0,0,0,0.7)';
  c.shadowBlur = 5;
  c.fillStyle = '#ffffff';
  c.fillText(text, padX, canvas.height / 2 + 2);
  const tex = new CanvasTexture(canvas);
  tex.minFilter = LinearFilter;
  const mat = new SpriteMaterial({ map: tex, transparent: true, depthTest: false });
  const sprite = new Sprite(mat);
  const h = 0.9;
  sprite.scale.set(h * (canvas.width / canvas.height), h, 1);
  sprite.renderOrder = 999;
  return sprite;
}

function makeChatBubble(text: string, color: string): Sprite {
  const font = 46;
  const padX = 26;
  const padY = 16;
  const maxW = 480;
  const tmp = document.createElement('canvas').getContext('2d')!;
  tmp.font = `bold ${font}px system-ui, sans-serif`;
  const rawW = tmp.measureText(text).width;
  const tw = Math.min(rawW, maxW);
  const canvas = document.createElement('canvas');
  canvas.width = Math.ceil(tw + padX * 2);
  canvas.height = font + padY * 2;
  const c = canvas.getContext('2d')!;
  c.font = `bold ${font}px system-ui, sans-serif`;
  c.textBaseline = 'middle';
  const r = canvas.height / 2;
  c.fillStyle = color + '55';
  c.strokeStyle = color + 'cc';
  c.lineWidth = 3;
  c.beginPath();
  c.moveTo(r, 0);
  c.arcTo(canvas.width, 0, canvas.width, canvas.height, r);
  c.arcTo(canvas.width, canvas.height, 0, canvas.height, r);
  c.arcTo(0, canvas.height, 0, 0, r);
  c.arcTo(0, 0, canvas.width, 0, r);
  c.closePath();
  c.fill();
  c.stroke();
  c.shadowColor = 'rgba(0,0,0,0.7)';
  c.shadowBlur = 6;
  c.fillStyle = '#ffffff';
  const display = rawW > maxW ? text.slice(0, 28) + '…' : text;
  c.fillText(display, padX, canvas.height / 2 + 2);
  const tex = new CanvasTexture(canvas);
  tex.minFilter = LinearFilter;
  const mat = new SpriteMaterial({ map: tex, transparent: true, depthTest: false });
  const sprite = new Sprite(mat);
  const h = 1.05;
  sprite.scale.set(h * (canvas.width / canvas.height), h, 1);
  sprite.renderOrder = 1000;
  return sprite;
}

class RemotePlayerEntry {
  readonly body = new Group();
  readonly targetPos = new Vector3();
  targetHeading = 0;
  lastSeen = Date.now();

  private chatBubble?: Sprite;
  private chatBubbleTimer = 0;
  private readonly label: Sprite;
  private readonly disposables: { dispose: () => void }[] = [];

  constructor(
    private readonly scene: Scene,
    readonly username: string,
    private readonly gradient: DataTexture,
    private readonly entityScale: number,
  ) {
    const color = playerColor(username);
    const s = entityScale;
    const h = AVATAR_HEIGHT * s;

    // Cuerpo — cilindro cel-shaded con el color del jugador
    const bodyGeo = new CylinderGeometry(0.4 * s, 0.4 * s, h * 0.65, 8);
    const bodyMat = new MeshToonMaterial({
      color: new Color(color),
      gradientMap: gradient,
    });
    const bodyMesh = new Mesh(bodyGeo, bodyMat);
    bodyMesh.position.y = h * 0.325;
    bodyMesh.castShadow = true;
    this.disposables.push(bodyGeo, bodyMat);

    // Cabeza — esfera ligeramente más oscura
    const headGeo = new SphereGeometry(0.42 * s, 8, 6);
    const headColor = new Color(color).multiplyScalar(0.78);
    const headMat = new MeshToonMaterial({ color: headColor, gradientMap: gradient });
    const headMesh = new Mesh(headGeo, headMat);
    headMesh.position.y = h * 0.82;
    headMesh.castShadow = true;
    this.disposables.push(headGeo, headMat);

    // Etiqueta de nombre con color del jugador
    this.label = makeLabel(username, color);
    this.label.position.y = h + 0.5 * s;
    this.disposables.push(
      this.label.material as SpriteMaterial,
      (this.label.material as SpriteMaterial).map!,
    );

    this.body.add(bodyMesh, headMesh, this.label);
    scene.add(this.body);
  }

  showBubble(text: string): void {
    this.removeBubble();
    const color = playerColor(this.username);
    this.chatBubble = makeChatBubble(text, color);
    this.chatBubble.position.y = AVATAR_HEIGHT * this.entityScale + 1.8 * this.entityScale;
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
    // Lerp suave hacia la posición objetivo
    const lerp = 1 - Math.pow(0.001, dt);
    this.body.position.lerp(this.targetPos, lerp);

    // Interpolar heading (ángulo) corrigiendo el wrap-around
    let dh = this.targetHeading - this.body.rotation.y;
    if (dh > Math.PI) dh -= Math.PI * 2;
    if (dh < -Math.PI) dh += Math.PI * 2;
    this.body.rotation.y += dh * lerp;

    // Tick del globo de chat
    if (this.chatBubble && this.chatBubbleTimer > 0) {
      this.chatBubbleTimer -= dt;
      if (this.chatBubbleTimer <= 0) this.removeBubble();
    }
  }

  dispose(): void {
    this.removeBubble();
    this.scene.remove(this.body);
    for (const d of this.disposables) d.dispose();
  }
}

/**
 * Administra los avatares de los jugadores remotos en la escena Three.js.
 * Los avatares se crean al recibir la primera actualización de posición y se
 * eliminan tras TIMEOUT_MS sin actualizaciones (jugador desconectado/salió).
 */
export class RemotePlayerManager {
  private readonly players = new Map<string, RemotePlayerEntry>();

  constructor(
    private readonly scene: Scene,
    private readonly gradient: DataTexture,
    private readonly entityScale: number,
    /** Username del jugador local — sus propias posiciones se ignoran. */
    private readonly localUsername: string,
  ) {}

  /** Recibe una actualización de posición de un jugador remoto. */
  updatePlayer(username: string, x: number, y: number, z: number, heading: number): void {
    if (username === this.localUsername) return;

    let entry = this.players.get(username);
    if (!entry) {
      entry = new RemotePlayerEntry(this.scene, username, this.gradient, this.entityScale);
      // Teleportar a la posición inicial para evitar el lerp desde (0,0,0)
      entry.body.position.set(x, y, z);
      entry.targetHeading = heading;
      entry.body.rotation.y = heading;
      this.players.set(username, entry);
    }
    entry.targetPos.set(x, y, z);
    entry.targetHeading = heading;
    entry.lastSeen = Date.now();
  }

  /** Muestra un globo de chat sobre el avatar de un jugador remoto. */
  showChatBubble(username: string, text: string): void {
    this.players.get(username)?.showBubble(text);
  }

  /** Llama en cada frame. Actualiza posiciones y elimina avatares inactivos. */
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
