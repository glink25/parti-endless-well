import { impactWindow, quality, rainSoak } from './visualTiming'
import * as T from 'three'
import { field, fieldVertex, finish, blur, vertex } from './optics'
import { detailMap, weatherMix } from './surfaces'
import type { Pt } from './shared'

const plane = new T.PlaneGeometry(2, 2)
const screenCamera = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1)
const target = (depthBuffer = false) => new T.WebGLRenderTarget(1, 1, { depthBuffer })
const modes = { blackHole: 0, halve: 1, balance: 2, annihilate: 3, explosion: 4 }
type Mode = keyof typeof modes
const project = new T.Vector3()
export class Pipeline {
  private layers = new T.Scene()
  private pool: T.Mesh<T.PlaneGeometry, T.ShaderMaterial>[] = []
  private world = target(true)
  private fx = target()
  private horizontal = target()
  private vertical = target()
  private lens = new T.Vector4()
  private reduced = matchMedia('(prefers-reduced-motion: reduce)')
  private blurMaterial = new T.ShaderMaterial({
    vertexShader: vertex,
    fragmentShader: blur,
    depthTest: false,
    depthWrite: false,
    uniforms: { inputMap: { value: this.fx.texture }, stepUV: { value: new T.Vector2() } },
  })
  private composite = new T.ShaderMaterial({
    vertexShader: vertex,
    fragmentShader: finish,
    depthTest: false,
    depthWrite: false,
    uniforms: {
      worldMap: { value: this.world.texture },
      effects: { value: this.fx.texture },
      bloom: { value: this.vertical.texture },
      lens: { value: this.lens },
      mono: { value: 0 },
      reduced: { value: 0 },
    },
  })
  private quad = new T.Mesh(plane, this.composite)
  private time = 0
  private flash = -10
  private count = 0
  private scale = 2
  private cost = 0
  private budget = 0
  constructor(private gl: T.WebGLRenderer) {
    this.world.depthTexture = new T.DepthTexture(1, 1, T.UnsignedIntType)
    this.world.texture.colorSpace = T.SRGBColorSpace
    if (gl.extensions.has('EXT_color_buffer_float') || gl.extensions.has('EXT_color_buffer_half_float'))
      this.fx.texture.type = T.HalfFloatType
    this.quad.frustumCulled = false
  }
  begin(t: number, weather?: string, rainAge = 0) {
    const dt = Math.min(0.1, t - this.time)
    // Hysteresis keeps temporary targets stable around the quality threshold.
    if (this.count && dt > 0) {
      const next = quality(this.cost, this.scale, dt)
      this.cost = next.cost
      this.scale = next.divisor
    }
    this.time = t
    this.count = this.budget = 0
    this.lens.set(0, 0, 0, 0)
    for (const m of this.pool) m.visible = false
    weatherMix.x = Math.max(weatherMix.x * Math.exp(-0.68 * dt), weather === 'rain' ? rainSoak(rainAge) : 0)
    weatherMix.y = T.MathUtils.damp(
      weatherMix.y,
      weather === 'snow' ? 1 : 0,
      weather === 'snow' ? 0.75 : 1.15,
      dt,
    )
    if (weatherMix.x < 0.002) weatherMix.x = 0
    if (weatherMix.y < 0.002) weatherMix.y = 0
    weatherMix.z = t % 1024
  }
  reset() {
    weatherMix.set(0, 0, 0)
    this.flash = -10
  }
  private layer() {
    const material = new T.ShaderMaterial({
      vertexShader: fieldVertex,
      fragmentShader: field,
      transparent: true,
      premultipliedAlpha: true,
      depthTest: false,
      depthWrite: false,
      uniforms: {
        atlas: { value: detailMap },
        depthMap: { value: this.world.depthTexture },
        resolution: { value: new T.Vector2() },
        planes: { value: new T.Vector2() },
        age: { value: 0 },
        seconds: { value: 0 },
        kind: { value: 0 },
        reduced: { value: 0 },
      },
    })
    const mesh = new T.Mesh(plane, material)
    mesh.rotation.x = -Math.PI / 2
    this.pool.push(mesh)
    this.layers.add(mesh)
    return mesh
  }
  add(mode: Mode, q: Pt, y: number, r: number, k: number, camera: T.PerspectiveCamera) {
    if (k < 0 || k >= 1 || this.count >= 10 || (mode === 'explosion' && this.count >= 6)) return
    project.set(q.x, y, q.y)
    const distance = camera.position.distanceTo(project)
    project.project(camera)
    const ry = (r * camera.projectionMatrix.elements[5]!) / (2 * distance),
      rx = ry / camera.aspect
    if (Math.abs(project.x) > 1 + rx * 2.5 || Math.abs(project.y) > 1 + ry * 2.5 || project.z > 1) return
    const cost = Math.min(1, rx * ry * 4)
    if (mode === 'explosion' && this.budget + cost > 2.8) return
    this.budget += cost
    const mesh = this.pool[this.count] ?? this.layer()
    this.count++
    mesh.visible = true
    mesh.position.set(q.x, y + 5, q.y)
    mesh.scale.set(r, r * 1.14, 1)
    const u = mesh.material.uniforms
    u.kind!.value = modes[mode]
    u.age!.value = k
    u.seconds!.value = this.time % 4096
    u.reduced!.value = Number(this.reduced.matches)
    u.planes!.value.set(camera.near, camera.far)
    if (mode === 'blackHole' && rx > this.lens.z)
      this.lens.set(0.5 + project.x * 0.5, 0.5 + project.y * 0.5, rx, ry)
    if (impactWindow(mode, r, k) && this.time - this.flash > 1.25) this.flash = this.time
  }
  render(scene: T.Scene, camera: T.PerspectiveCamera) {
    const gl = this.gl
    if (!this.count) {
      gl.render(scene, camera)
      return
    }
    const { width, height } = gl.domElement
    const w = Math.ceil(width / this.scale),
      h = Math.ceil(height / this.scale)
    if (this.world.width !== width || this.world.height !== height) this.world.setSize(width, height)
    if (this.fx.width !== w || this.fx.height !== h) {
      this.fx.setSize(w, h)
      this.horizontal.setSize(Math.ceil(w / 2), Math.ceil(h / 2))
      this.vertical.setSize(this.horizontal.width, this.horizontal.height)
    }
    for (let i = 0; i < this.count; i++) this.pool[i]!.material.uniforms.resolution!.value.set(w, h)
    gl.setRenderTarget(this.world)
    gl.render(scene, camera)
    gl.setRenderTarget(this.fx)
    const clearAlpha = gl.getClearAlpha()
    gl.setClearAlpha(0)
    gl.render(this.layers, camera)
    gl.setClearAlpha(clearAlpha)
    this.quad.material = this.blurMaterial
    const b = this.blurMaterial.uniforms
    b.inputMap!.value = this.fx.texture
    b.stepUV!.value.set(2.4 / this.horizontal.width, 0)
    gl.setRenderTarget(this.horizontal)
    gl.render(this.quad, screenCamera)
    b.inputMap!.value = this.horizontal.texture
    b.stepUV!.value.set(0, 2.4 / this.vertical.height)
    gl.setRenderTarget(this.vertical)
    gl.render(this.quad, screenCamera)
    const u = this.composite.uniforms
    u.mono!.value = this.reduced.matches
      ? 0
      : 1 - T.MathUtils.smoothstep(this.time - this.flash, 0.035, 0.135)
    u.reduced!.value = Number(this.reduced.matches)
    this.quad.material = this.composite
    gl.setRenderTarget(null)
    gl.render(this.quad, screenCamera)
  }
}
