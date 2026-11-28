// Post-processing: bloom on things that glow, then a gentle colour grade with
// paper grain and a soft vignette. (The retired Painted and Storybook looks,
// with their Kuwahara filter, ink edges and tilt-shift, are gone.)
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';

const GradeShader = {
  uniforms: {
    tDiffuse: { value: null }, res: { value: new THREE.Vector2(1, 1) },
    tint: { value: new THREE.Vector3(1, 1, 1) }, sat: { value: 1 }, contrast: { value: 1 }, paper: { value: 0.25 }, vign: { value: 0.25 }
  },
  vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
  fragmentShader: `
    uniform sampler2D tDiffuse; uniform vec2 res;
    uniform vec3 tint; uniform float sat, contrast, paper, vign;
    varying vec2 vUv;
    float h(vec2 p){ return fract(sin(dot(p, vec2(12.9898,78.233))) * 43758.5453); }
    float n2(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.0-2.0*f); return mix(mix(h(i), h(i+vec2(1,0)), f.x), mix(h(i+vec2(0,1)), h(i+vec2(1,1)), f.x), f.y); }
    float lum(vec3 c){ return dot(c, vec3(0.299, 0.587, 0.114)); }
    void main(){
      vec2 uv = vUv;
      vec3 col = texture2D(tDiffuse, uv).rgb;
      float g = lum(col); col = mix(vec3(g), col, sat);
      col = (col - 0.5) * contrast + 0.5;
      col *= tint;
      float grain = n2(uv * res / 2.2) - 0.5, fibre = n2(uv * vec2(res.x / 9.0, res.y / 60.0)) - 0.5;
      col *= 1.0 + paper * (grain * 0.09 + fibre * 0.05);
      col = mix(col, col * vec3(1.02, 1.0, 0.95), paper * 0.4);
      float v = smoothstep(0.95, 0.3, length((uv - 0.5) * vec2(1.1, 1.0)));
      col *= mix(1.0, v, vign);
      gl_FragColor = vec4(clamp(col, 0.0, 1.0), 1.0);
    }`
};

export function createPost(renderer) {
  let PR = Math.min(devicePixelRatio, 1.5);
  const composer = new EffectComposer(renderer);
  composer.setPixelRatio(PR);
  const renderPass = new RenderPass(new THREE.Scene(), new THREE.PerspectiveCamera());
  composer.addPass(renderPass);
  const bloom = new UnrealBloomPass(new THREE.Vector2(512, 512), 0.4, 0.55, 0.88);
  composer.addPass(bloom);
  composer.addPass(new OutputPass());
  const grade = new ShaderPass(GradeShader);
  composer.addPass(grade);
  return {
    bloom,
    // (#360) how sharply the world is drawn (dots per screen point)
    setSharpness(p) { PR = p; composer.setPixelRatio(p); const s = renderer.getSize(new THREE.Vector2()); grade.uniforms.res.value.set(s.x * PR, s.y * PR); bloom.resolution.set(s.x / 2, s.y / 2); },
    resize(w, h) { composer.setSize(w, h); grade.uniforms.res.value.set(w * PR, h * PR); bloom.resolution.set(w / 2, h / 2); },
    setGrade(g) { const u = grade.uniforms; u.tint.value.set(...g.tint); u.sat.value = g.sat; u.contrast.value = g.contrast; u.paper.value = g.paper; u.vign.value = g.vign; },
    render(scene, camera, dt) { renderPass.scene = scene; renderPass.camera = camera; composer.render(dt); }
  };
}
