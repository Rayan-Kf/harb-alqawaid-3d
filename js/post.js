// معالجة الصورة بعد الرسم: توهّج النار والشمس، وتدريج ألوان وحبيبات مثل كاميرا حقيقية.
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';

const GRADE = {
  uniforms: { tDiffuse: { value: null }, uT: { value: 0 }, uHit: { value: 0 } },
  vertexShader: 'varying vec2 vUv; void main(){ vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
  fragmentShader: `varying vec2 vUv; uniform sampler2D tDiffuse; uniform float uT; uniform float uHit;
    float h(vec2 p){ return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453); }
    void main(){
      vec2 d=vUv-.5; float r=dot(d,d);
      vec2 o=d*r*(.006+uHit*.014);
      vec3 c=vec3(texture2D(tDiffuse,vUv+o).r,texture2D(tDiffuse,vUv).g,texture2D(tDiffuse,vUv-o).b);
      if(!(c.r>=0.&&c.g>=0.&&c.b>=0.)) c=vec3(.2); float l=dot(c,vec3(.299,.587,.114));
      c=mix(vec3(l),c,.93);
      c=mix(c,c*c*(3.-2.*c),.28);
      c*=mix(vec3(.99,1.,1.03),vec3(1.03,1.,.95),smoothstep(.1,.75,l));
      c+=(h(vUv*900.+fract(uT)*37.)-.5)*.022;
      gl_FragColor=vec4(c*(1.-r*.5),1.);
    }`,
};

export class PostFX {
  constructor(renderer, scene, camera) {
    const s = renderer.getSize(new THREE.Vector2()), pr = renderer.getPixelRatio();
    const rt = new THREE.WebGLRenderTarget(s.x * pr, s.y * pr, { type: THREE.HalfFloatType, samples: 4 });
    this.c = new EffectComposer(renderer, rt);
    this.c.addPass(new RenderPass(scene, camera));
    this.bloom = new UnrealBloomPass(new THREE.Vector2(s.x / 2, s.y / 2), 0.32, 0.65, 1.15);
    // لون غير صالح من أي مكان ينقلب مربعات سودا مع التوهج، فنوقفه هنا
    const hp = this.bloom.materialHighPassFilter, line = 'vec4 texel = texture2D( tDiffuse, vUv );'; hp.fragmentShader = hp.fragmentShader.replace(line, `${line} texel = (texel.r >= 0. && texel.g >= 0. && texel.b >= 0.) ? min(texel, vec4(400.)) : vec4(0.);`); hp.needsUpdate = true;
    this.c.addPass(this.bloom);
    this.c.addPass(new OutputPass());
    this.grade = new ShaderPass(GRADE);
    this.c.addPass(this.grade);
    this.hit = 0;
  }
  setSize(w, h, pr) { this.c.setPixelRatio(pr); this.c.setSize(w, h); }
  render(dt, t) {
    this.hit *= Math.exp(-dt * 3.5);
    this.grade.uniforms.uT.value = t; this.grade.uniforms.uHit.value = this.hit;
    this.c.render(dt);
  }
}
