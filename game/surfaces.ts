import * as T from 'three'

// One seamless RGBA atlas: cloud cover, frost seams, pool depth and grain.
function atlas() {
  const size = 256,
    data = new Uint8Array(size * size * 4)
  let seed = 203
  const rand = () => ((seed = Math.imul(1664525, seed) + 1013904223) >>> 0) / 4294967296
  const grid = Float32Array.from({ length: size * size }, rand)
  const sample = (x: number, y: number, n: number) => grid[((y + n) % n) * size + ((x + n) % n)]!
  function noise(x: number, y: number, n: number) {
    const i = Math.floor(x * n),
      j = Math.floor(y * n),
      u = x * n - i,
      v = y * n - j
    const row = (k: number) => sample(i, k, n) * (1 - u) + sample(i + 1, k, n) * u
    return row(j) * (1 - v) + row(j + 1) * v
  }
  for (let y = 0; y < size; y++)
    for (let x = 0; x < size; x++) {
      const u = x / size,
        v = y / size
      const grain = noise(u, v, 128)
      const cloud = 0.47 * noise(u, v, 4) + 0.28 * noise(u, v, 8) + 0.17 * noise(u, v, 16) + 0.08 * grain
      const px = u * 9 + noise(u, v, 16) * 0.23,
        py = v * 9 + noise(v, u, 16) * 0.23
      let nearest = 9,
        next = 9
      for (let i = Math.floor(px) - 1; i <= Math.floor(px) + 1; i++)
        for (let j = Math.floor(py) - 1; j <= Math.floor(py) + 1; j++) {
          const d = (px - i - sample(i, j, 9)) ** 2 + (py - j - sample(j + 3, i, 9)) ** 2
          if (d < nearest) {
            next = nearest
            nearest = d
          } else next = Math.min(next, d)
        }
      data.set(
        [255 * cloud, 255 * Math.max(0, 1 - (next - nearest) * 9), 255 * noise(u, v, 8), 255 * grain],
        4 * (y * size + x),
      )
    }
  const map = new T.DataTexture(data, size, size)
  map.wrapS = map.wrapT = T.RepeatWrapping
  map.generateMipmaps = true
  map.minFilter = T.LinearMipmapLinearFilter
  map.magFilter = T.LinearFilter
  map.needsUpdate = true
  return map
}
export const detailMap = atlas()
export const weatherMix = new T.Vector3()
export type Coat = 'base' | 'wet' | 'chill' | 'frozen'
const strength = { base: [0, 0], wet: [0.96, 0], chill: [0, 0.44], frozen: [0, 1] }
export function surface(metal: boolean, coat: Coat) {
  const mat = new T.MeshStandardMaterial({
    flatShading: true,
    metalness: metal ? 0.36 : 0,
    roughness: metal ? 0.32 : 0.87,
  })
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uAtlas = { value: detailMap }
    shader.uniforms.uClimate = { value: weatherMix }
    shader.uniforms.uCoat = { value: new T.Vector2(...strength[coat]) }
    const varying = 'varying vec3 vSurface;\nvarying vec2 vSkin;\n'
    shader.vertexShader =
      varying +
      shader.vertexShader.replace(
        '#include <project_vertex>',
        `
   #include <project_vertex>
   vec4 surfaceVertex=vec4(transformed,1.);
   vec3 skinPos=position;
   #ifdef USE_INSTANCING
    surfaceVertex=instanceMatrix*surfaceVertex;
    vec3 extent=vec3(length(instanceMatrix[0].xyz),length(instanceMatrix[1].xyz),length(instanceMatrix[2].xyz));
    skinPos*=extent;
    if(extent.x>50. && extent.z>30.)skinPos=surfaceVertex.xyz;
   #endif
   vSurface=(modelMatrix*surfaceVertex).xyz;
   vSkin=skinPos.xz+vec2(.37,.63)*skinPos.y;
  `,
      )
    shader.fragmentShader =
      varying +
      `
   uniform sampler2D uAtlas;
   uniform vec3 uClimate;
   uniform vec2 uCoat;
  ` +
      shader.fragmentShader
        .replace(
          '#include <color_fragment>',
          `
    #include <color_fragment>
    float wet=max(uClimate.x,uCoat.x);
    float snow=uClimate.y;
    float ice=uCoat.y;
    float gleam=0.;
    if(wet+snow+ice>.001){
      vec3 n=normalize(cross(dFdx(vSurface),dFdy(vSurface)));
      vec2 uv=vSkin/144.;
      vec4 mask=texture2D(uAtlas,uv);
      float up=smoothstep(-.1,.96,n.y);
      float bank=smoothstep(.68,1.08,up*.59+mask.r*.47+mask.a*.1-(1.-snow)*.58)*snow;
      if(snow>.001)bank*=smoothstep(.21,.49,texture2D(uAtlas,uv*.32+.24).r+.12);
      bank*=1.-ice;
      // A continuous satin finish on vertical faces. Puddles and rings only on horizontal stone.
      float level=smoothstep(.87,.995,n.y);
      float film=wet*(.44+.31*up)*(1.-bank);
      if(wet>.001){
        vec2 ground=vSurface.xz;
        vec2 largeUV=mat2(.83,.56,-.56,.83)*ground/570.;
        vec4 broad=texture2D(uAtlas,largeUV);
        float depth=broad.r*.64+broad.b*.22+mask.r*.14;
        float pool=level*smoothstep(.64-.19*wet,.71-.19*wet,depth);
        film+=.24*wet*pool*(1.-bank);
        vec3 eye=normalize(cameraPosition-vSurface);
        float rim=pow(clamp(1.-abs(dot(n,eye)),.0,1.),3.);
        vec2 reflected=reflect(-eye,n).xz;
        float sheen=texture2D(uAtlas,reflected*.44+largeUV*.16+vec2(uClimate.z*.003,0.)).r;
        gleam=film*(.055*rim+pool*(.026+.19*smoothstep(.34,.72,sheen)));
        // Cell-scoped, staggered impacts. No moving bead pattern on walls or clothing.
        vec2 cell=ground/64.;
        vec2 id=floor(cell);
        vec3 seed=texture2D(uAtlas,(mod(mat2(37.,17.,-13.,46.)*id,256.)+.5)/256.,-10.).rba;
        float a=fract(.67*uClimate.z+seed.z*13.)*3.8;
        vec2 offset=fract(cell)-.24-.52*seed.xy;
        float ring=abs(length(offset)-(.025+.2*a));
        float ripple=1.-smoothstep(.006,.029,ring);
        gleam+=pool*ripple*.32*max(0.,1.-a)*wet;
      }
      diffuseColor.rgb*=mix(vec3(1.),vec3(.44,.55,.68),film);
      wet=film;
      diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.59,.74,.91)*(.79+mask.a*.18),bank);
      if(ice>.001){
        vec4 frost=texture2D(uAtlas,vSkin/94.);
        float vein=frost.g;
        vec3 crystal=mix(vec3(.018,.21,.41),vec3(.46,.97,1.),frost.r+vein*.6);
        diffuseColor.rgb=mix(diffuseColor.rgb,crystal,.67*ice);
        gleam+=ice*(vein*.63+pow(1.-abs(dot(n,normalize(cameraPosition-vSurface))),3.)*.71);
      }
    }
  `,
        )
        .replace(
          '#include <roughnessmap_fragment>',
          `
   #include <roughnessmap_fragment>
   roughnessFactor=mix(roughnessFactor,.27,wet);
   roughnessFactor=mix(roughnessFactor,.17,ice);
  `,
        )
        .replace(
          '#include <opaque_fragment>',
          `
   outgoingLight+=vec3(.41,.81,1.)*gleam;
   #include <opaque_fragment>
  `,
        )
  }
  return mat
}
