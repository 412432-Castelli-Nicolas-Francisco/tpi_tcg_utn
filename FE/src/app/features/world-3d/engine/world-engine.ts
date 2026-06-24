import { DataTexture, PerspectiveCamera, Vector2, Vector3, WebGLRenderer } from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { OutlinePass } from 'three/examples/jsm/postprocessing/OutlinePass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';

import { buildScene, BuiltScene } from './scene-builder';
import { buildGlbScene } from './glb-scene-builder';
import { getLobby, LobbyId } from './lobbies';
import { CreatureManager } from './creatures';
import { EXHIBITS_BY_GEN, ExhibitManager } from './exhibits';
import { PlayerController } from './player-controller';
import { RemotePlayerManager } from './remote-player-manager';
import { NpcManager, NpcSpec } from './npcs';
import { createToonGradient } from './toon';

/**
 * Datos de cada generación para el cartel del entrenador-guía de su museo.
 * IMPORTANTE: solo se usan modelos de entrenador con OJOS bien horneados (iris).
 * Varios bakes quedaron con el globo ocular blanco (p. ej. principal, senior,
 * junior, league, friend); esos NO se usan acá. Modelos con ojos verificados:
 * dragon, esper, electricity, ice, tnursing, tbattle, mr, bbmr, bbmetal.
 */
const MUSEUM_GUIDES = [
  { region: 'Kanto',  gen: 1, model: 'character-trainer-dragon.glb',      color: '#4caf50' },
  { region: 'Johto',  gen: 2, model: 'character-trainer-esper.glb',       color: '#5b8def' },
  { region: 'Hoenn',  gen: 3, model: 'character-trainer-electricity.glb', color: '#e25c5c' },
  { region: 'Sinnoh', gen: 4, model: 'character-trainer-ice.glb',         color: '#b06ad6' },
] as const;

/**
 * Orquesta la escena 3D: renderer, cámara, post-proceso (contorno cel), loop,
 * resize y liberación de recursos. Desacoplado de Angular: el componente solo
 * lo crea/destruye.
 *
 * El loop se pausa cuando la pestaña queda oculta y respeta prefers-reduced-motion
 * (renderiza un único frame estático).
 */
export class WorldEngine {
  private readonly renderer: WebGLRenderer;
  private readonly camera: PerspectiveCamera;
  private readonly gradient: DataTexture;
  private readonly built: BuiltScene;
  private readonly player: PlayerController;
  private readonly creatures: CreatureManager;
  private readonly exhibits: ExhibitManager[] = [];
  private readonly remotePlayers: RemotePlayerManager;
  private readonly npcs: NpcManager;
  private readonly playerPos = new Vector3();

  private readonly composer: EffectComposer;
  private readonly outlinePass: OutlinePass;

  private rafId = 0;
  private running = false;
  private lastTime = 0;
  private readonly reducedMotion: boolean;

  private readonly onResize = () => this.resize();
  private readonly onVisibility = () => {
    if (document.hidden) this.pause();
    else this.start();
  };

  constructor(
    private readonly canvas: HTMLCanvasElement,
    private readonly playerName: string,
    lobbyId: LobbyId = 'base',
  ) {
    this.reducedMotion =
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;

    // antialias:false a propósito: con EffectComposer el MSAA del canvas se
    // descarta (se renderiza a un target propio), así que activarlo solo
    // gastaba GPU sin verse. El borde lo da el OutlinePass.
    this.renderer = new WebGLRenderer({ canvas, antialias: false });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.25));

    this.camera = new PerspectiveCamera(60, 1, 0.1, 600);
    this.camera.position.set(0, 7, 14);

    this.gradient = createToonGradient(4);
    const lobby = getLobby(lobbyId);
    this.built =
      lobby.kind === 'procedural'
        ? buildScene(this.gradient, EXHIBITS_BY_GEN.map((defs) => defs.length))
        : buildGlbScene(this.gradient, lobby);

    // Post-proceso: contorno "tinta" sobre el personaje (estética cel).
    this.composer = new EffectComposer(this.renderer);
    this.composer.addPass(new RenderPass(this.built.scene, this.camera));
    this.outlinePass = new OutlinePass(
      new Vector2(1, 1),
      this.built.scene,
      this.camera,
    );
    this.outlinePass.edgeStrength = 3.5;
    this.outlinePass.edgeGlow = 0;
    this.outlinePass.edgeThickness = 1.0;
    this.outlinePass.visibleEdgeColor.set('#15110c');
    this.outlinePass.hiddenEdgeColor.set('#15110c');
    this.composer.addPass(this.outlinePass);
    this.composer.addPass(new OutputPass());

    this.player = new PlayerController(
      this.built.scene,
      this.camera,
      this.built.worldRadius,
      this.built.obstacles,
      this.playerName,
      this.canvas,
      this.built.ground,
      lobby.entityScale ?? 1,
      (character) => {
        this.outlinePass.selectedObjects = [character];
      },
    );

    this.remotePlayers = new RemotePlayerManager(
      this.built.scene,
      this.gradient,
      lobby.entityScale ?? 1,
      playerName,
    );

    this.creatures = new CreatureManager(
      this.built.scene,
      this.built.worldRadius,
    );
    // Las criaturas deambulan sobre y=0 (no siguen relieve); en los mapas .glb
    // con terreno quedarían enterradas, así que solo se cargan en el mundo plano.
    if (lobby.kind === 'procedural') {
      void this.creatures.load();
    }

    // Museos A/B/C/D: cada generación en su corredor, plantada sobre los
    // pedestales en orden de Pokédex (Museo A=Gen1, B=Gen2, C=Gen3, D=Gen4).
    const museums = [
      this.built.exhibitSpots,
      this.built.exhibitSpots2,
      this.built.exhibitSpots3,
      this.built.exhibitSpots4,
    ];
    museums.forEach((spots, gen) => {
      const defs = EXHIBITS_BY_GEN[gen];
      if (!spots?.length || !defs?.length) return;
      const mgr = new ExhibitManager(this.built.scene, [...spots], [...defs]);
      this.exhibits.push(mgr);
      void mgr.load();
    });

    // Entrenadores fijos: un guía en la entrada de cada museo con su generación,
    // más un anfitrión junto al spawn que explica el lobby. Solo en el mundo
    // procedural (los mapas .glb no tienen museos).
    const npcSpecs: NpcSpec[] = [];
    if (lobby.kind === 'procedural') {
      npcSpecs.push({
        x: 6, z: 6, heading: -2.4,
        name: 'Anfitrión',
        message: '¡Bienvenido! Este es el lobby: el lugar para conocer gente nueva y hacer amigos. Caminá hacia el norte para visitar los museos.',
        model: 'character-trainer-tnursing.glb',
        color: '#ffcf3f',
      });
      for (const entrance of this.built.museumEntrances) {
        const guide = MUSEUM_GUIDES[entrance.genIndex];
        if (!guide || !EXHIBITS_BY_GEN[entrance.genIndex]?.length) continue;
        npcSpecs.push({
          x: entrance.x, z: entrance.z, heading: 0,
          name: `Guía Gen ${guide.gen}`,
          message: `Estás en el Museo de la Generación ${guide.gen} (región ${guide.region}). Adentro vas a encontrar a los Pokémon de esta generación. ¡Disfrutá la visita!`,
          model: guide.model,
          color: guide.color,
        });
      }
    }
    this.npcs = new NpcManager(this.built.scene, npcSpecs, lobby.entityScale ?? 1);

    this.resize();
    window.addEventListener('resize', this.onResize);
    document.addEventListener('visibilitychange', this.onVisibility);
  }

  /** Bloquea/desbloquea el movimiento para el input de chat. */
  setChatActive(active: boolean): void {
    this.player.setChatActive(active);
    this.npcs.setBlocked(active);
  }

  /** Copia la posición actual del jugador a un Vector3 reutilizable. */
  private syncPlayerPos(): Vector3 {
    const s = this.player.getState();
    return this.playerPos.set(s.x, s.y, s.z);
  }

  /** Muestra el mensaje como globo sobre el jugador. */
  sendChat(text: string): void {
    this.player.showChatBubble(text);
  }

  /** Color del jugador local (para el log de chat en el componente). */
  get playerColor(): string {
    return this.player.color;
  }

  /** Posición, orientación y modelo del jugador local (para enviar por WS). */
  getLocalPlayerState(): { x: number; y: number; z: number; heading: number; trainerModel: string } {
    return this.player.getState();
  }

  /** Actualiza o crea el avatar de un jugador remoto. */
  updateRemotePlayer(username: string, x: number, y: number, z: number, heading: number, trainerModel: string): void {
    this.remotePlayers.updatePlayer(username, x, y, z, heading, trainerModel);
  }

  /** Muestra un globo de chat sobre la cabeza del jugador remoto. */
  showRemoteChatBubble(username: string, text: string): void {
    this.remotePlayers.showChatBubble(username, text);
  }

  start(): void {
    if (this.running) return;
    this.running = true;
    this.lastTime = performance.now();

    if (this.reducedMotion) {
      this.player.update(0);
      this.creatures.update(0);
      this.npcs.update(0, this.syncPlayerPos());
      for (const ex of this.exhibits) ex.update(0, this.camera.position);
      this.built.update(0);
      this.composer.render();
      this.running = false;
      return;
    }
    this.rafId = requestAnimationFrame(this.tick);
  }

  pause(): void {
    this.running = false;
    if (this.rafId) cancelAnimationFrame(this.rafId);
    this.rafId = 0;
  }

  private readonly tick = (now: number) => {
    if (!this.running) return;
    const dt = Math.min((now - this.lastTime) / 1000, 0.05);
    this.lastTime = now;
    const elapsed = now / 1000;

    this.player.update(dt);
    this.remotePlayers.update(dt);
    this.creatures.update(dt);
    this.npcs.update(dt, this.syncPlayerPos());
    for (const ex of this.exhibits) ex.update(dt, this.camera.position);
    this.built.update(elapsed);
    this.composer.render();

    this.rafId = requestAnimationFrame(this.tick);
  };

  private resize(): void {
    const w = this.canvas.clientWidth || window.innerWidth;
    const h = this.canvas.clientHeight || window.innerHeight;
    this.renderer.setSize(w, h, false);
    this.composer.setSize(w, h);
    // El contorno se calcula a media resolución: la detección de bordes casi no
    // se nota a esa escala y ahorra mucho fill-rate en el pass más caro.
    this.outlinePass.setSize(Math.round(w / 2), Math.round(h / 2));
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
  }

  /** Libera TODO: loop, listeners, geometrías, materiales, post-proceso, WebGL. */
  dispose(): void {
    this.pause();
    window.removeEventListener('resize', this.onResize);
    document.removeEventListener('visibilitychange', this.onVisibility);
    this.player.dispose();
    this.remotePlayers.dispose();
    this.npcs.dispose();
    this.creatures.dispose();
    for (const ex of this.exhibits) ex.dispose();
    this.exhibits.length = 0;
    this.built.dispose();
    this.gradient.dispose();
    this.composer.dispose();
    this.renderer.dispose();
    this.renderer.forceContextLoss();
  }
}
