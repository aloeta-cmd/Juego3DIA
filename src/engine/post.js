// Postprocesado ligero según la calidad:
//  alta  → bloom a media resolución + gradación (viñeta, contraste, saturación)
//  media → solo gradación
//  baja  → render directo
import * as THREE from 'three';
// Las pasadas se cargan bajo demanda: en calidad baja no se descargan.
let passes = null;
const loadPasses = () =>
  (passes ??= Promise.all([
    import('three/addons/postprocessing/EffectComposer.js'),
    import('three/addons/postprocessing/RenderPass.js'),
    import('three/addons/postprocessing/UnrealBloomPass.js'),
    import('three/addons/postprocessing/ShaderPass.js'),
    import('three/addons/postprocessing/OutputPass.js'),
  ]).then(([a, b, c, d, e]) => ({ ...a, ...b, ...c, ...d, ...e })));

const GradeShader = {
  uniforms: {
    tDiffuse: { value: null },
    vignette: { value: 0.35 },
    saturation: { value: 1.05 },
    contrast: { value: 1.04 },
    hurt: { value: 0 }, // 0..1: desatura y enrojece los bordes con poca salud
    tint: { value: new THREE.Color(1, 1, 1) },
  },
  vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
  fragmentShader: `
    uniform sampler2D tDiffuse; uniform float vignette, saturation, contrast, hurt; uniform vec3 tint;
    varying vec2 vUv;
    void main(){
      vec4 c = texture2D(tDiffuse, vUv);
      float l = dot(c.rgb, vec3(0.2126, 0.7152, 0.0722));
      float sat = saturation * (1.0 - hurt * 0.7);
      c.rgb = mix(vec3(l), c.rgb, sat);
      c.rgb = (c.rgb - 0.5 * l) * contrast + 0.5 * l;
      c.rgb *= tint;
      vec2 d = vUv - 0.5;
      float v = smoothstep(0.85, 0.25, length(d * vec2(1.15, 1.0)));
      c.rgb *= mix(1.0, v, vignette + hurt * 0.35);
      c.rgb += vec3(0.25, 0.0, 0.02) * hurt * (1.0 - v);
      gl_FragColor = c;
    }`,
};

export class Post {
  constructor(renderer, scene, camera, { msaa = 4 } = {}) {
    this.msaa = msaa;
    this.renderer = renderer;
    this.scene = scene;
    this.camera = camera;
    this.mode = 'baja';
    this.composer = null;
  }

  setMode(mode) {
    if (mode === this.mode && (mode === 'baja' || this.composer)) return;
    this.mode = mode;
    for (const pass of this.composer?.passes ?? []) pass.dispose();
    this.composer?.dispose();
    this.composer = this.grade = this.bloom = null;
    if (mode === 'baja') return;
    const token = (this.token = (this.token || 0) + 1);
    loadPasses().then(P => {
      if (token === this.token && this.mode === mode) this.build(mode, P);
    });
  }

  build(mode, { EffectComposer, RenderPass, UnrealBloomPass, ShaderPass, OutputPass }) {
    // MSAA en el render target (el antialias del lienzo no se aplica al postprocesado)
    const rt = new THREE.WebGLRenderTarget(innerWidth, innerHeight, { type: THREE.HalfFloatType, samples: this.msaa });
    const c = new EffectComposer(this.renderer, rt);
    // La escena se pinta siempre en el segundo búfer (hay dos intercambios por fotograma):
    // el primero solo recibe pasadas a pantalla completa y no necesita MSAA ni profundidad.
    c.renderTarget1.samples = 0;
    c.renderTarget1.depthBuffer = false;
    c.addPass(new RenderPass(this.scene, this.camera));
    if (mode === 'alta') {
      this.bloom = new UnrealBloomPass(new THREE.Vector2(innerWidth / 2, innerHeight / 2), 0.5, 0.45, 0.9);
      c.addPass(this.bloom);
    } else this.bloom = null;
    c.addPass(new OutputPass()); // tone mapping + espacio de color
    this.grade = new ShaderPass(GradeShader);
    c.addPass(this.grade);
    this.composer = c;
    this.resize();
    if (this.pendingGrade) this.setGrade(this.pendingGrade);
  }

  resize() {
    if (!this.composer) return;
    this.composer.setPixelRatio(this.renderer.getPixelRatio());
    this.composer.setSize(innerWidth, innerHeight);
    // el bloom trabaja a media resolución para ahorrar
    this.bloom?.setSize(innerWidth / 2, innerHeight / 2);
  }

  setHurt(h) {
    if (this.grade) this.grade.uniforms.hurt.value = h;
  }
  setGrade(g) {
    this.pendingGrade = g;
    const { vignette, saturation, contrast, bloom } = g;
    if (this.grade) {
      if (vignette !== undefined) this.grade.uniforms.vignette.value = vignette;
      if (saturation !== undefined) this.grade.uniforms.saturation.value = saturation;
      if (contrast !== undefined) this.grade.uniforms.contrast.value = contrast;
    }
    if (this.bloom && bloom !== undefined) this.bloom.strength = bloom;
  }

  render() {
    if (this.composer) this.composer.render();
    else this.renderer.render(this.scene, this.camera);
  }
}
