import {
  AfterViewInit,
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  OnDestroy,
  ViewChild,
  input,
} from '@angular/core';
import * as THREE from 'three';

const vertex = `
varying vec2 vUv;

void main() {
  vUv = uv;

  gl_Position = projectionMatrix * modelViewMatrix * vec4(position.xyz, 1.0);
}
`;

const fragment = `
uniform float uTime;
uniform vec2 uResolution;
uniform vec3 uColor1;
uniform vec3 uColor2;

varying vec2 vUv;

float random (in vec2 st) {
  return fract(sin(dot(st.xy, vec2(12.9898,78.233))) * 43758.5453123);
}

float noise (in vec2 st) {
  vec2 i = floor(st);
  vec2 f = fract(st);

  float a = random(i);
  float b = random(i + vec2(1.0, 0.0));
  float c = random(i + vec2(0.0, 1.0));
  float d = random(i + vec2(1.0, 1.0));

  vec2 u = f * f * (3.0 - 2.0 * f);

  return mix(a, b, u.x) +
    (c - a)* u.y * (1.0 - u.x) +
    (d - b) * u.x * u.y;
}

#define OCTAVES 6
float fbm (in vec2 st) {
  float value = 0.0;
  float amplitude = .5;
  float frequency = 0.;

  for (int i = 0; i < OCTAVES; i++) {
    value += amplitude * noise(st);
    st *= 2.;
    amplitude *= .5;
  }
  return value;
}

void main() {
  float velocity = 60.001;
  float scale = 0.01;
  float brightness = 0.5;
  float shift = 1.0;

  vec2 customFragCoord = vec2(gl_FragCoord.x, gl_FragCoord.y - uTime * velocity) * scale;
  float noise1 = fbm(customFragCoord);
  float noise2 = brightness * (fbm(customFragCoord + noise1 - (uTime / 6.0)) * shift);

  float verticalGradient = 0.7 * gl_FragCoord.y / uResolution.y;

  vec3 cDark = vec3(15, 17, 26) / 255.0;

  vec3 color = mix(uColor1 / 255.0, cDark, noise2) + mix(uColor2 / 255.0, cDark, noise1);

  vec3 tint = uColor1 / 255.0;
  vec3 fire = color - vec3(verticalGradient) - noise2 + noise1 * tint * 0.9 + tint * 0.18;
  gl_FragColor = vec4(clamp(fire, 0.0, 1.0), 1.0);
}
`;

@Component({
  selector: 'app-flame-canvas',
  standalone: true,
  template: `<canvas #canvas style="display:block;width:100%;height:100%"></canvas>`,
  styles: [':host { display: block; width: 100%; height: 100%; }'],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class FlameCanvasComponent implements AfterViewInit, OnDestroy {
  @ViewChild('canvas') canvasRef!: ElementRef<HTMLCanvasElement>;

  readonly color1 = input<[number, number, number]>([255, 80, 20]);
  readonly color2 = input<[number, number, number]>([200, 0, 0]);

  private renderer!: THREE.WebGLRenderer;
  private material!: THREE.ShaderMaterial;
  private geometry!: THREE.PlaneGeometry;
  private mesh!: THREE.Mesh;
  private camera!: THREE.PerspectiveCamera;
  private scene!: THREE.Scene;
  private animId = 0;
  private lastFrameTime = 0;
  private readonly targetInterval = 1000 / 30;
  private ro!: ResizeObserver;

  ngAfterViewInit(): void {
    this.initThree();
  }

  ngOnDestroy(): void {
    cancelAnimationFrame(this.animId);
    this.ro?.disconnect();
    // Three.js no libera geometría/material al destruir el renderer: hay que
    // hacerlo explícitamente o quedan colgados en VRAM al re-montar el modal.
    this.geometry?.dispose();
    this.material?.dispose();
    // Soltar el contexto WebGL de inmediato en vez de esperar al GC evita el
    // warning "Too many active WebGL contexts" al abrir/cerrar ranked repetidas
    // veces (los navegadores limitan a ~16 contextos simultáneos).
    this.renderer?.forceContextLoss();
    this.renderer?.dispose();
  }

  private initThree(): void {
    const canvas = this.canvasRef.nativeElement;
    const w = canvas.clientWidth || canvas.offsetWidth || 1;
    const h = canvas.clientHeight || canvas.offsetHeight || 1;

    this.renderer = new THREE.WebGLRenderer({ canvas });
    this.renderer.setPixelRatio(window.devicePixelRatio);
    this.renderer.setSize(w, h);
    this.renderer.setClearColor('#0F111A', 1);
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;

    this.camera = new THREE.PerspectiveCamera(70, w / h, 0.001, 1000);
    this.camera.position.set(0, 0, 2);

    this.scene = new THREE.Scene();

    this.geometry = new THREE.PlaneGeometry(1, 1, 1, 1);

    this.material = new THREE.ShaderMaterial({
      uniforms: {
        uResolution: { value: new THREE.Vector2(w, h) },
        uTime: { value: 0 },
        uColor1: { value: new THREE.Vector3(...this.color1()) },
        uColor2: { value: new THREE.Vector3(...this.color2()) },
      },
      vertexShader: vertex,
      fragmentShader: fragment,
    });

    this.mesh = new THREE.Mesh(this.geometry, this.material);
    this.scene.add(this.mesh);

    this.resize(w, h);

    this.ro = new ResizeObserver(([entry]) => {
      const { width, height } = entry.contentRect;
      this.resize(width, height);
    });
    this.ro.observe(canvas);

    this.animate();
  }

  private resize(width: number, height: number): void {
    this.renderer.setSize(width, height);
    this.camera.aspect = width / height;
    this.camera.fov = 2 * (180 / Math.PI) * Math.atan(1 / (2 * this.camera.position.z));
    this.camera.updateProjectionMatrix();
    if (width / height > 1) {
      this.mesh.scale.x = this.mesh.scale.y = width / height;
    }
    this.material.uniforms['uResolution'].value.set(width, height);
  }

  private animate = (now: number = 0): void => {
    this.animId = requestAnimationFrame(this.animate);
    if (now - this.lastFrameTime < this.targetInterval) return;
    this.lastFrameTime = now;
    this.material.uniforms['uTime'].value += 0.05;
    this.renderer.render(this.scene, this.camera);
  };
}
