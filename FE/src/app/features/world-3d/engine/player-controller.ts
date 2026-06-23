import {
  AnimationAction,
  AnimationClip,
  AnimationMixer,
  Box3,
  CanvasTexture,
  Group,
  LinearFilter,
  LoopRepeat,
  Object3D,
  PerspectiveCamera,
  Raycaster,
  Scene,
  Sprite,
  SpriteMaterial,
  Vector3,
} from 'three';

import { loadGltf, modelUrl } from './asset-loader';
import { Obstacle } from './scene-builder';
import { playerColor } from './player-color';

/**
 * Avatares de entrenador disponibles. Para agregar uno nuevo:
 *   1. Correr add_trainer.sh en pkm-pipeline (genera el .glb con bake + Walking)
 *   2. Agregar el filename acá
 * Todos deben tener el clip "Walking" (lo genera el pipeline).
 */
const CHARACTER_URLS = [
  'character-trainer-dragon.glb',
  'character-trainer-primitive.glb',
  'character-trainer-water.glb',
  'character-trainer-grass.glb',
  'character-trainer-electricity.glb',
  'character-trainer-fire.glb',
  'character-trainer-esper.glb',
  'character-trainer-normal.glb',
  'character-trainer-principal.glb',
  'character-trainer-junior.glb',
  'character-trainer-senior.glb',
  'character-trainer-friend.glb',
  'character-trainer-future.glb',
  'character-trainer-tbattle.glb',
  'character-trainer-tmath.glb',
  'character-trainer-thistory.glb',
  'character-trainer-tnursing.glb',
  'character-trainer-thome.glb',
  'character-trainer-tecology.glb',
  'character-trainer-tlanguage.glb',
  'character-trainer-ground.glb',
  'character-trainer-insect.glb',
  'character-trainer-steel.glb',
  'character-trainer-league.glb',
  'character-trainer-ice.glb',
  'character-trainer-ghost.glb',
  'character-trainer-battle.glb',
  'character-trainer-poison.glb',
  'character-trainer-mr.glb',
  'character-trainer-eviil.glb',
  // agregar más acá a medida que se generan con add_trainer.sh
];

/** Altura objetivo del personaje en el mundo (auto-escala el modelo). */
const CHARACTER_HEIGHT = 4;

/**
 * Cola barajada para asignar modelos sin repetición hasta agotar todos.
 * Vive a nivel de módulo → persiste entre instancias dentro de la misma
 * sesión de página, asegurando que cada jugador ve un entrenador distinto.
 */
let _trainerDeck: string[] = [];

function pickTrainer(): string {
  if (_trainerDeck.length === 0) {
    _trainerDeck = [...CHARACTER_URLS];
    for (let i = _trainerDeck.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [_trainerDeck[i], _trainerDeck[j]] = [_trainerDeck[j], _trainerDeck[i]];
    }
  }
  return _trainerDeck.pop()!;
}

/**
 * Personaje local controlado con WASD/flechas, con cámara en tercera persona
 * que lo sigue suavemente. Carga un .glb riggeado (CC0) y reproduce idle/walk
 * con AnimationMixer; mientras carga, el grupo existe pero vacío.
 *
 * La cámara se orbita arrastrando el mouse (botón izquierdo) o con un dedo
 * en pantallas táctiles. WASD siempre mueve relativo al ángulo de cámara.
 */
export class PlayerController {
  private readonly body = new Group();
  private readonly keys = new Set<string>();
  private readonly velocity = new Vector3();
  private readonly camTarget = new Vector3();
  private readonly camDesired = new Vector3();

  private readonly speed = 14; // unidades/segundo
  private heading = 0;

  // ── Órbita de cámara (se escalan con entityScale en el constructor) ───
  private cameraYaw = 0;           // ángulo horizontal (radianes)
  private cameraPitch = 0.48;      // ángulo vertical fijo (rad, ~27°)
  private readonly camDist: number;   // distancia al jugador
  private readonly camHeight: number; // altura base sobre el jugador
  /** Altura efectiva del personaje (CHARACTER_HEIGHT * entityScale). */
  private readonly charHeight: number;

  private isDragging = false;
  private lastMouseX = 0;
  private lastTouchX = 0;

  private mixer?: AnimationMixer;
  private walkAction?: AnimationAction;

  // ── Idle "respiración" por código + transición suave caminar↔quieto ───
  private character?: Object3D;     // el modelo dentro de body (para la respiración)
  private charFootY = 0;            // y base del modelo (pies en el piso)
  private idleTime = 0;             // acumulador para el seno de respiración
  private animSpeed = 0;            // 0 = quieto, 1 = caminando (eased)
  private static readonly BREATH_FREQ = 1.9;   // rad/s (~0.3 Hz, respiración lenta)

  private readonly disposables: { dispose: () => void }[] = [];
  private readonly onKeyDown = (e: KeyboardEvent) => this.setKey(e, true);
  private readonly onKeyUp = (e: KeyboardEvent) => this.setKey(e, false);
  // Al perder el foco (cambio de pestaña/ventana, abrir un menú) el navegador no
  // entrega el keyup → la tecla quedaba "apretada" y el personaje seguía
  // caminando solo. Vaciar las teclas en ese caso lo frena.
  private readonly onBlur = () => this.keys.clear();

  private readonly playerRadius: number;

  // ── Seguimiento de terreno (mapas .glb con relieve) ───────────────────
  private readonly groundRay = new Raycaster();
  private readonly rayOrigin = new Vector3();
  private static readonly RAY_DOWN = new Vector3(0, -1, 0);
  /** Frame del clip Walking usado como pose de "quieto" (postura natural de pie). */
  private static readonly IDLE_POSE_TIME = 0.53;
  private groundY = 0; // última altura de suelo conocida (suaviza saltos)

  private nameLabel?: Sprite;

  // ── Chat bubble ───────────────────────────────────────────────────────
  private chatBubble?: Sprite;
  private chatBubbleTimer = 0;
  private chatActive = false;
  /** Color asignado a este jugador (determinístico por nombre). */
  readonly color: string;
  /** Modelo de entrenador asignado a este jugador en esta sesión. */
  readonly trainerModel: string;

  // Listeners de mouse/touch guardados para poder removerlos en dispose()
  private readonly onMouseDown  = (e: MouseEvent) => {
    // preventDefault evita que el arrastre seleccione texto del HUD/página y que
    // el navegador inicie un drag nativo del canvas (que abría una pestaña nueva).
    e.preventDefault();
    this.isDragging = true;
    this.lastMouseX = e.clientX;
  };
  private readonly onMouseMove  = (e: MouseEvent) => {
    if (!this.isDragging) return;
    this.cameraYaw -= (e.clientX - this.lastMouseX) * 0.005;
    this.lastMouseX = e.clientX;
  };
  private readonly onMouseUp   = () => { this.isDragging = false; };
  private readonly onTouchStart = (e: TouchEvent) => { this.lastTouchX = e.touches[0].clientX; };
  private readonly onTouchMove  = (e: TouchEvent) => {
    this.cameraYaw -= (e.touches[0].clientX - this.lastTouchX) * 0.005;
    this.lastTouchX = e.touches[0].clientX;
  };

  constructor(
    private readonly scene: Scene,
    private readonly camera: PerspectiveCamera,
    private readonly worldRadius: number,
    private readonly obstacles: Obstacle[],
    /** Nombre/username a mostrar sobre el personaje. */
    private readonly playerName: string,
    /** Canvas del renderer — usado para capturar drag de cámara. */
    private readonly canvas: HTMLCanvasElement,
    /**
     * Objeto sobre el que seguir el relieve (raycast). Undefined → mundo plano
     * (escena procedural): el jugador se queda en y=0.
     */
    private readonly ground: Object3D | undefined,
    /**
     * Escala del personaje relativa al mapa (1 = mundo procedural; <1 en mapas
     * .glb grandes para que no se vea gigante). Escala altura, cámara y radio.
     */
    entityScale = 1,
    /** Se llama cuando el modelo está listo, con sus meshes (para outline). */
    private readonly onReady?: (character: Object3D) => void,
  ) {
    this.charHeight = CHARACTER_HEIGHT * entityScale;
    this.camDist = 14 * entityScale;
    this.camHeight = 7 * entityScale;
    this.playerRadius = 1.2 * entityScale;
    this.color = playerColor(playerName);
    this.trainerModel = pickTrainer();

    scene.add(this.body);
    void this.loadCharacter();
    window.addEventListener('keydown', this.onKeyDown);
    window.addEventListener('keyup', this.onKeyUp);
    window.addEventListener('blur', this.onBlur);

    canvas.addEventListener('mousedown',  this.onMouseDown);
    window.addEventListener('mousemove',  this.onMouseMove);
    window.addEventListener('mouseup',    this.onMouseUp);
    canvas.addEventListener('touchstart', this.onTouchStart, { passive: true });
    canvas.addEventListener('touchmove',  this.onTouchMove,  { passive: true });
  }

  private async loadCharacter(): Promise<void> {
    try {
      const model = await loadGltf(modelUrl(this.trainerModel));
      const char = model.scene;

      // Auto-escala a una altura fija y apoya los pies en y=0.
      const box = new Box3().setFromObject(char);
      const size = box.getSize(new Vector3());
      const scale = this.charHeight / (size.y || 1);
      char.scale.setScalar(scale);
      char.position.y = -box.min.y * scale;
      char.traverse((o) => {
        o.castShadow = true;
      });
      this.body.add(char);
      this.character = char;
      this.charFootY = char.position.y;

      // Cartel de nombre flotando sobre la cabeza.
      this.nameLabel = this.makeNameLabel(this.playerName);
      this.nameLabel.position.y = this.charHeight + 1;
      this.body.add(this.nameLabel);

      this.mixer = new AnimationMixer(char);
      // El clip "Idle" de este modelo está roto (mantiene la pose-T). Usamos
      // "Walking" para todo: su timeScale se interpola entre 0 (quieto) y 1
      // (caminando) → arranque/frenado suaves. Quieto, además, una "respiración"
      // por código (ver update) le da vida sin depender de un clip de idle.
      this.walkAction = this.makeAction(model.animations, 'Walking');
      if (this.walkAction) {
        this.walkAction.play();
        this.walkAction.time = PlayerController.IDLE_POSE_TIME;
        this.walkAction.timeScale = 0; // arranca quieto (sin avanzar el walk)
      }

      this.onReady?.(char);
    } catch {
      // Si el modelo falla, el mundo sigue navegable sin personaje visible.
    }
  }

  /** Crea un sprite-billboard con el nombre dentro de una "píldora" oscura. */
  private makeNameLabel(text: string): Sprite {
    const font = 56;
    const padX = 32;
    const padY = 20;
    const canvas = document.createElement('canvas');
    const ctx = canvas.getContext('2d') as CanvasRenderingContext2D;
    ctx.font = `bold ${font}px system-ui, sans-serif`;
    const textW = ctx.measureText(text).width;
    canvas.width = Math.ceil(textW + padX * 2);
    canvas.height = font + padY * 2;

    const c = canvas.getContext('2d') as CanvasRenderingContext2D;
    c.font = `bold ${font}px system-ui, sans-serif`;
    c.textBaseline = 'middle';
    const r = canvas.height / 2;
    c.fillStyle = 'rgba(21,17,12,0.74)';
    c.beginPath();
    c.moveTo(r, 0);
    c.arcTo(canvas.width, 0, canvas.width, canvas.height, r);
    c.arcTo(canvas.width, canvas.height, 0, canvas.height, r);
    c.arcTo(0, canvas.height, 0, 0, r);
    c.arcTo(0, 0, canvas.width, 0, r);
    c.closePath();
    c.fill();
    c.fillStyle = '#ffffff';
    c.fillText(text, padX, canvas.height / 2 + 2);

    const tex = new CanvasTexture(canvas);
    tex.minFilter = LinearFilter;
    const mat = new SpriteMaterial({ map: tex, transparent: true, depthTest: false });
    const sprite = new Sprite(mat);
    const h = 0.95;
    sprite.scale.set(h * (canvas.width / canvas.height), h, 1);
    sprite.renderOrder = 999;
    this.disposables.push(tex, mat);
    return sprite;
  }

  private makeAction(clips: AnimationClip[], name: string): AnimationAction | undefined {
    if (!this.mixer) return undefined;
    const clip = AnimationClip.findByName(clips, name) ?? clips[0];
    if (!clip) return undefined;
    const action = this.mixer.clipAction(clip);
    action.setLoop(LoopRepeat, Infinity);
    return action;
  }

  /** Posición, orientación y modelo para sincronizar con otros jugadores. */
  getState(): { x: number; y: number; z: number; heading: number; trainerModel: string } {
    return {
      x: this.body.position.x,
      y: this.body.position.y,
      z: this.body.position.z,
      heading: this.heading,
      trainerModel: this.trainerModel,
    };
  }

  /** Bloquea el movimiento mientras el jugador escribe en el chat. */
  setChatActive(active: boolean): void {
    this.chatActive = active;
    if (active) this.keys.clear();
  }

  /**
   * Muestra un globo de texto flotando sobre la cabeza del jugador.
   * La duración es proporcional a la longitud del mensaje.
   */
  showChatBubble(text: string): void {
    this.removeChatBubble();
    if (!text.trim() || !this.nameLabel) return;
    this.chatBubble = this.makeChatBubble(text, this.color);
    this.chatBubble.position.y = this.charHeight + 2.8;
    this.body.add(this.chatBubble);
    // mínimo 4 s, más ~120 ms por carácter
    this.chatBubbleTimer = Math.max(4, text.length * 0.12);
  }

  private removeChatBubble(): void {
    if (this.chatBubble) {
      this.body.remove(this.chatBubble);
      (this.chatBubble.material as SpriteMaterial).map?.dispose();
      (this.chatBubble.material as SpriteMaterial).dispose();
      this.chatBubble = undefined;
      this.chatBubbleTimer = 0;
    }
  }

  private makeChatBubble(text: string, color: string): Sprite {
    const font = 48;
    const padX = 28;
    const padY = 18;
    const maxW = 520;

    // Primero medimos el texto para saber el ancho real
    const tmp = document.createElement('canvas').getContext('2d')!;
    tmp.font = `bold ${font}px system-ui, sans-serif`;
    const rawW = tmp.measureText(text).width;
    const textW = Math.min(rawW, maxW);

    const canvas = document.createElement('canvas');
    canvas.width = Math.ceil(textW + padX * 2);
    canvas.height = font + padY * 2;

    const c = canvas.getContext('2d')!;
    c.font = `bold ${font}px system-ui, sans-serif`;
    c.textBaseline = 'middle';

    // Fondo redondeado semitransparente en el color del jugador
    const r = canvas.height / 2;
    c.fillStyle = color + '55'; // ~33% opacidad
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

    // Texto blanco con sombra suave para legibilidad
    c.shadowColor = 'rgba(0,0,0,0.7)';
    c.shadowBlur = 6;
    c.fillStyle = '#ffffff';
    // Recortar texto si supera maxW
    const displayText = rawW > maxW
      ? c.measureText(text).width > maxW ? text.slice(0, 30) + '…' : text
      : text;
    c.fillText(displayText, padX, canvas.height / 2 + 2);

    const tex = new CanvasTexture(canvas);
    tex.minFilter = LinearFilter;
    const mat = new SpriteMaterial({ map: tex, transparent: true, depthTest: false });
    const sprite = new Sprite(mat);
    const h = 1.1;
    sprite.scale.set(h * (canvas.width / canvas.height), h, 1);
    sprite.renderOrder = 1000;
    return sprite;
  }

  private setKey(e: KeyboardEvent, down: boolean): void {
    if (this.chatActive) return; // ignorar teclas mientras se escribe
    const k = e.key.toLowerCase();
    if (['w', 'a', 's', 'd', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright'].includes(k)) {
      if (down) this.keys.add(k);
      else this.keys.delete(k);
      e.preventDefault();
    }
  }

  /** Avanza la simulación, anima y reposiciona la cámara. Llamar cada frame. */
  update(dt: number): void {
    const fwd =
      (this.keys.has('w') || this.keys.has('arrowup') ? 1 : 0) +
      (this.keys.has('s') || this.keys.has('arrowdown') ? -1 : 0);
    const str =
      (this.keys.has('d') || this.keys.has('arrowright') ? 1 : 0) +
      (this.keys.has('a') || this.keys.has('arrowleft') ? -1 : 0);

    // Movimiento relativo al yaw de cámara:
    // forward = dirección opuesta a la cámara en XZ
    // right   = perpendicular a forward (90° en sentido horario)
    const sinY = Math.sin(this.cameraYaw);
    const cosY = Math.cos(this.cameraYaw);
    this.velocity.set(
      -sinY * fwd + cosY * str,
      0,
      -cosY * fwd - sinY * str,
    );

    const moving = this.velocity.lengthSq() > 0;
    if (moving) {
      this.velocity.normalize().multiplyScalar(this.speed * dt);
      this.body.position.add(this.velocity);

      const r = Math.hypot(this.body.position.x, this.body.position.z);
      if (r > this.worldRadius) {
        this.body.position.multiplyScalar(this.worldRadius / r);
      }

      this.resolveCollisions();

      this.heading = Math.atan2(this.velocity.x, this.velocity.z);
      this.body.rotation.y = this.heading;
    }

    this.followGround(dt);

    // Transición suave caminar↔quieto: el clip Walking acelera/frena su timeScale
    // entre 0 y 1 en vez de prenderse/apagarse de golpe.
    const targetSpeed = moving ? 1 : 0;
    this.animSpeed += (targetSpeed - this.animSpeed) * (1 - Math.pow(0.0009, dt));
    if (this.walkAction) this.walkAction.timeScale = this.animSpeed;
    this.mixer?.update(dt);

    // Idle "respiración": cuando está quieto (peso = 1 - animSpeed), un leve
    // sube-y-baja + balanceo sobre el modelo. Se desvanece al empezar a caminar.
    this.idleTime += dt;
    if (this.character) {
      const w = 1 - this.animSpeed;
      const f = this.idleTime * PlayerController.BREATH_FREQ;
      this.character.position.y = this.charFootY + Math.sin(f) * this.charHeight * 0.012 * w;
      this.character.rotation.z = Math.sin(f * 0.5) * 0.02 * w;
    }

    // Tick del globo de chat: desaparece cuando expira el timer
    if (this.chatBubble && this.chatBubbleTimer > 0) {
      this.chatBubbleTimer -= dt;
      if (this.chatBubbleTimer <= 0) this.removeChatBubble();
    }

    this.updateCamera(dt);
  }

  /**
   * Mantiene al jugador sobre el relieve del mapa: raycast hacia abajo desde
   * muy arriba de su posición XZ y apoya los pies en el primer impacto. Suaviza
   * la altura para que rampas/escalones no se sientan bruscos. Sin `ground`
   * (mundo procedural plano) no hace nada → el jugador queda en y=0.
   */
  private followGround(dt: number): void {
    if (!this.ground) return;
    this.rayOrigin.set(this.body.position.x, 1000, this.body.position.z);
    this.groundRay.set(this.rayOrigin, PlayerController.RAY_DOWN);
    const hit = this.groundRay.intersectObject(this.ground, true)[0];
    if (hit) {
      this.groundY = hit.point.y;
    }
    // Lerp suave hacia la altura del suelo (evita teletransportes en bordes).
    const lerp = 1 - Math.pow(0.0001, dt);
    this.body.position.y += (this.groundY - this.body.position.y) * lerp;
  }

  /** Empuja al jugador fuera de cualquier casa con la que se solape. */
  private resolveCollisions(): void {
    for (const o of this.obstacles) {
      const dx = this.body.position.x - o.x;
      const dz = this.body.position.z - o.z;
      const dist = Math.hypot(dx, dz);
      const min = o.radius + this.playerRadius;
      if (dist > 0 && dist < min) {
        const push = (min - dist) / dist;
        this.body.position.x += dx * push;
        this.body.position.z += dz * push;
      }
    }
  }


  private updateCamera(dt: number): void {
    const sinY = Math.sin(this.cameraYaw);
    const cosY = Math.cos(this.cameraYaw);
    const sinP = Math.sin(this.cameraPitch);
    const cosP = Math.cos(this.cameraPitch);

    // Posición deseada: orbita alrededor del jugador según yaw y pitch
    this.camDesired.set(
      this.body.position.x + sinY * cosP * this.camDist,
      this.body.position.y + sinP * this.camDist + this.camHeight * (1 - cosP),
      this.body.position.z + cosY * cosP * this.camDist,
    );

    const lerp = 1 - Math.pow(0.0015, dt);
    this.camera.position.lerp(this.camDesired, lerp);

    this.camTarget.set(this.body.position.x, this.body.position.y + 2, this.body.position.z);
    this.camera.lookAt(this.camTarget);
  }

  dispose(): void {
    this.removeChatBubble();
    window.removeEventListener('keydown', this.onKeyDown);
    window.removeEventListener('keyup', this.onKeyUp);
    window.removeEventListener('blur', this.onBlur);
    this.canvas.removeEventListener('mousedown',  this.onMouseDown);
    window.removeEventListener('mousemove',  this.onMouseMove);
    window.removeEventListener('mouseup',    this.onMouseUp);
    this.canvas.removeEventListener('touchstart', this.onTouchStart);
    this.canvas.removeEventListener('touchmove',  this.onTouchMove);
    this.mixer?.stopAllAction();
    this.scene.remove(this.body);
    for (const d of this.disposables) d.dispose();
  }
}
