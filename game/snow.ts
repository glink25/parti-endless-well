import * as T from 'three'

// A single static seed buffer feeds the wind, depth layers and tumbling flakes.
export const snowVertex = `
uniform float seconds;
uniform float density;
uniform float intensity;
uniform vec3 focus;
uniform vec2 span;
varying vec3 flake;
void main(){
  float layer=position.z;
  float seed=position.x*83.+position.y*27.;
  float elapsed=seconds*(.23+.35*layer);
  float h=fract(seed-elapsed);
  float gust=sin(seconds*1.8+position.y*4.);
  vec2 wind=vec2(-elapsed*171.+gust*27.+sin(seed+seconds*3.)*11.,sin(seed+seconds*1.4)*14.);
  vec2 center=focus.xz+vec2(0.,176.);
  vec2 xz=mod(position.xy*span+wind-center+span*.5,span)-span*.5+center;
  vec3 world=vec3(xz.x,focus.y+h*450.-38.,xz.y);
  vec4 eye=viewMatrix*vec4(world,1.);
  gl_Position=projectionMatrix*eye;
  float size=2.6+layer*4.+pow(layer,8.)*8.;
  gl_PointSize=clamp(size*density*1000./max(200.,-eye.z),1.6,34.);
  flake=vec3(layer,seed+seconds*(1.+layer),intensity*smoothstep(.02,.18,h)*(1.-smoothstep(.86,1.,h)));
}`
export const snowFragment = `
varying vec3 flake;
void main(){
  vec2 p=gl_PointCoord*2.-1.;
  float r=length(p);
  if(r>1.) discard;
  float alpha=1.-smoothstep(.22,1.,r);
  if(flake.x>.84){
    float theta=atan(p.y,p.x+.0001)+flake.y;
    float spine=abs(sin(3.*theta))*r;
    float branch=abs(spine-.16)*2.+abs(r-.56);
    float star=1.-smoothstep(.03,.24,min(spine,branch));
    alpha=max(alpha*.58,star*(1.-smoothstep(.65,1.,r)));
  }
  gl_FragColor=vec4(.84,.94,1.,alpha*(.54+.45*flake.x)*flake.z);
  #include <colorspace_fragment>
}`
export class Snowfall {
  private uniforms = {
    seconds: { value: 0 },
    density: { value: 1 },
    intensity: { value: 0 },
    focus: { value: new T.Vector3() },
    span: { value: new T.Vector2() },
  }
  private points: T.Points
  private time = 0
  constructor(scene: T.Scene) {
    const seeds = new Float32Array(1600 * 3)
    let seed = 74
    for (let i = 0; i < seeds.length; i++)
      seeds[i] = ((seed = Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296
    const geo = new T.BufferGeometry()
    geo.setAttribute('position', new T.BufferAttribute(seeds, 3))
    this.points = new T.Points(
      geo,
      new T.ShaderMaterial({
        uniforms: this.uniforms,
        vertexShader: snowVertex,
        fragmentShader: snowFragment,
        transparent: true,
        depthWrite: false,
      }),
    )
    this.points.frustumCulled = false
    this.points.renderOrder = 5
    scene.add(this.points)
  }
  update(
    t: number,
    active: boolean,
    x: number,
    y: number,
    z: number,
    extent: number,
    aspect: number,
    dpr: number,
  ) {
    const u = this.uniforms
    const dt = Math.min(0.1, t - this.time)
    this.time = t
    u.intensity.value = T.MathUtils.damp(u.intensity.value, active ? 1 : 0, active ? 7 : 4, dt)
    this.points.visible = u.intensity.value > 0.01
    if (!this.points.visible) return
    u.seconds.value = t % 8192
    u.focus.value.set(x, y, z)
    u.density.value = dpr
    u.span.value.set(extent * aspect * 3.15 + 80, extent * 3.75 + 90)
    this.points.geometry.setDrawRange(0, Math.round(T.MathUtils.clamp(910 * aspect, 600, 1600)))
  }
}
