import {
  AnimationAction,
  AnimationClip,
  AnimationMixer,
  Box3,
  Group,
  LoopRepeat,
  Object3D,
  Scene,
  Vector3,
} from 'three';

import { loadGltf, modelUrl } from './asset-loader';
import { BubbleHandle, makeNameTag, makeSpeechBubble } from './bubble';

/** Definición de un entrenador fijo con el que se interactúa pulsando E. */
export interface NpcSpec {
  x: number;
  z: number;
  /** Yaw para que mire hacia donde llega el jugador. */
  heading: number;
  /** Nombre sobre la cabeza (siempre visible). */
  name: string;
  /** Mensaje que muestra al interactuar. */
  message: string;
  /** .glb del entrenador (mismo set que los jugadores). */
  model: string;
  /** Color de acento del globo/cartel y prompt. */
  color: string;
}

const CHAR_HEIGHT = 4;
/** Pose "de pie" tomada del clip Walking (igual que el jugador quieto). */
const IDLE_POSE_TIME = 0.53;
const BREATH_FREQ = 1.7;
/** Distancia a la que aparece el prompt "Pulsa E". */
const INTERACT_RADIUS = 7;
/** Distancia a la que el NPC gira a mirar de frente al jugador (> que interactuar). */
const LOOK_RADIUS = 13;
const PROMPT_COLOR = '#ffcf3f';

/** Un entrenador fijo: modelo + idle por código + nombre + globo de mensaje. */
class Npc {
  readonly body = new Group();
  readonly pos: Vector3;

  private character?: Object3D;
  private charFootY = 0;
  private idleTime = 0;
  private mixer?: AnimationMixer;
  private idleAction?: AnimationAction;
  private charHeight = CHAR_HEIGHT;

  private readonly nameTag: BubbleHandle;
  private prompt?: BubbleHandle;
  private bubble?: BubbleHandle;
  private bubbleTimer = 0;

  constructor(
    private readonly scene: Scene,
    readonly spec: NpcSpec,
    private readonly entityScale: number,
  ) {
    this.charHeight = CHAR_HEIGHT * entityScale;
    this.pos = new Vector3(spec.x, 0, spec.z);
    this.body.position.copy(this.pos);
    this.body.rotation.y = spec.heading;
    scene.add(this.body);

    this.nameTag = makeNameTag(spec.name, spec.color);
    this.nameTag.sprite.position.y = this.charHeight + 1;
    this.body.add(this.nameTag.sprite);

    void this.load();
  }

  private async load(): Promise<void> {
    try {
      const model = await loadGltf(modelUrl(this.spec.model));
      const char = model.scene;
      const box = new Box3().setFromObject(char);
      const size = box.getSize(new Vector3());
      const scale = this.charHeight / (size.y || 1);
      char.scale.setScalar(scale);
      char.position.y = -box.min.y * scale;
      char.traverse((o) => { o.castShadow = true; });
      this.body.add(char);
      this.character = char;
      this.charFootY = char.position.y;

      // OJO: el clip 'Idle' de estos modelos está roto (deja el modelo en pose-T,
      // por eso el jugador tampoco lo usa). Usamos el mismo método probado que el
      // jugador parado: "Walking" CONGELADO (timeScale 0) en una pose natural de
      // pie + respiración por código (ver update) para darle vida sin pose-T.
      this.mixer = new AnimationMixer(char);
      const clip = AnimationClip.findByName(model.animations, 'Walking') ?? model.animations[0];
      if (clip) {
        this.idleAction = this.mixer.clipAction(clip);
        this.idleAction.setLoop(LoopRepeat, Infinity);
        this.idleAction.play();
        this.idleAction.time = IDLE_POSE_TIME;
        this.idleAction.timeScale = 0;
      }
    } catch {
      // Sin modelo el NPC queda invisible pero el cartel sigue marcando el punto.
    }
  }

  /** Muestra/oculta el prompt "Pulsa E" flotando sobre la cabeza. */
  setPromptVisible(visible: boolean): void {
    if (visible && !this.prompt) {
      this.prompt = makeSpeechBubble('Interactuar · Pulsa E', {
        color: PROMPT_COLOR,
        worldScale: 0.85,
        tail: false,
      });
      this.prompt.sprite.position.y = this.charHeight + 2.1;
      this.body.add(this.prompt.sprite);
    } else if (!visible && this.prompt) {
      this.body.remove(this.prompt.sprite);
      this.prompt.dispose();
      this.prompt = undefined;
    }
  }

  /** Despliega el globo con el mensaje del entrenador. */
  interact(): void {
    this.removeBubble();
    this.bubble = makeSpeechBubble(this.spec.message, { color: this.spec.color });
    this.bubble.sprite.position.y = this.charHeight + 3.1;
    this.body.add(this.bubble.sprite);
    this.bubbleTimer = Math.max(4.5, this.spec.message.length * 0.07);
  }

  private removeBubble(): void {
    if (!this.bubble) return;
    this.body.remove(this.bubble.sprite);
    this.bubble.dispose();
    this.bubble = undefined;
    this.bubbleTimer = 0;
  }

  update(dt: number, playerPos: Vector3): void {
    // Respiración por código: sube/baja + leve balanceo. El "Walking" está
    // congelado (timeScale 0) solo para dar la pose de pie; el movimiento vivo
    // lo da este seno. Un poco más marcado que en el jugador para que se note.
    if (this.character) {
      this.idleTime += dt;
      const f = this.idleTime * BREATH_FREQ;
      this.character.position.y = this.charFootY + Math.sin(f) * this.charHeight * 0.02;
      this.character.rotation.z = Math.sin(f * 0.5) * 0.03;
    }

    // Mirar de frente al jugador cuando está cerca; volver a la pose original al
    // alejarse. Giro suave con wrap-around para tomar el camino corto.
    const dx = playerPos.x - this.pos.x;
    const dz = playerPos.z - this.pos.z;
    const near = dx * dx + dz * dz < LOOK_RADIUS * LOOK_RADIUS;
    const target = near ? Math.atan2(dx, dz) : this.spec.heading;
    let delta = target - this.body.rotation.y;
    while (delta > Math.PI) delta -= Math.PI * 2;
    while (delta < -Math.PI) delta += Math.PI * 2;
    this.body.rotation.y += delta * (1 - Math.pow(0.0012, dt));

    this.mixer?.update(dt);

    if (this.bubble && this.bubbleTimer > 0) {
      this.bubbleTimer -= dt;
      if (this.bubbleTimer <= 0) this.removeBubble();
    }
  }

  dispose(): void {
    this.removeBubble();
    this.setPromptVisible(false);
    this.nameTag.dispose();
    this.mixer?.stopAllAction();
    this.scene.remove(this.body);
  }
}

/**
 * Coordina los entrenadores fijos: idle, cartel de nombre, prompt de cercanía y
 * la interacción con E. Solo el NPC más cercano dentro del radio muestra el
 * prompt y responde a la tecla.
 */
export class NpcManager {
  private readonly npcs: Npc[] = [];
  private nearest?: Npc;
  private blocked = false;

  private readonly onKeyDown = (e: KeyboardEvent) => {
    if (this.blocked) return;
    if (e.key.toLowerCase() !== 'e') return;
    if (this.nearest) {
      e.preventDefault();
      this.nearest.interact();
    }
  };

  constructor(
    scene: Scene,
    specs: NpcSpec[],
    entityScale = 1,
  ) {
    for (const spec of specs) this.npcs.push(new Npc(scene, spec, entityScale));
    window.addEventListener('keydown', this.onKeyDown);
  }

  /** Bloquea la interacción mientras el jugador escribe en el chat. */
  setBlocked(blocked: boolean): void {
    this.blocked = blocked;
  }

  update(dt: number, playerPos: Vector3): void {
    let nearest: Npc | undefined;
    let nearestDist = INTERACT_RADIUS;
    for (const npc of this.npcs) {
      npc.update(dt, playerPos);
      const d = Math.hypot(playerPos.x - npc.pos.x, playerPos.z - npc.pos.z);
      if (d < nearestDist) {
        nearestDist = d;
        nearest = npc;
      }
    }
    if (nearest !== this.nearest) {
      this.nearest?.setPromptVisible(false);
      nearest?.setPromptVisible(true);
      this.nearest = nearest;
    }
  }

  dispose(): void {
    window.removeEventListener('keydown', this.onKeyDown);
    for (const npc of this.npcs) npc.dispose();
    this.npcs.length = 0;
  }
}
