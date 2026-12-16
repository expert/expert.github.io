import * as THREE from 'three'

type Glow = {
  position: THREE.Vector3
  color: THREE.Color
  radius: number
}

const BOUNDS = { x: -315, z: -216, size: 540 }
const LIGHT_SIZE = 1024
const LIGHT_FALLOFF = 3
const LIGHT_STRENGTH = 10
const LIGHT_REACH = new THREE.Vector2(3, 12)
const SHADE_SIZE = 1024
const SHADE_TOP = 64
const SHADE_CAMERA = 150
const SHADE_BLUR = 4
const SHADE_PASSES = 2
const SHADE_STRENGTH = 0.65
const SHADE_RANGE = 9

const lightTarget = new THREE.WebGLRenderTarget(LIGHT_SIZE, LIGHT_SIZE, { type: THREE.HalfFloatType, depthBuffer: false })
const lightCamera = new THREE.OrthographicCamera(BOUNDS.x, BOUNDS.x + BOUNDS.size, -BOUNDS.z, -BOUNDS.z - BOUNDS.size, -1, 1)
const lightScene = new THREE.Scene()
const glowQuad = new THREE.PlaneGeometry(2, 2)
const glowMaterial = new THREE.ShaderMaterial({
  uniforms: {
    falloff: { value: LIGHT_FALLOFF }
  },
  vertexShader: `varying vec2 vSpot;
varying vec3 vTint;
void main() {
  vSpot = position.xy;
  vTint = instanceColor;
  gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(position, 1.0);
}`,
  fragmentShader: `uniform float falloff;
varying vec2 vSpot;
varying vec3 vTint;
void main() {
  gl_FragColor = vec4(vTint * pow(max(1.0 - length(vSpot), 0.0), falloff), 1.0);
}`,
  blending: THREE.AdditiveBlending,
  depthTest: false,
  depthWrite: false
})
const placed = new THREE.Matrix4()
let glowMesh: THREE.InstancedMesh | undefined
let painter: THREE.WebGLRenderer | undefined

const lamps: Glow[] = []
const signals: Glow[] = []
const windows: Glow[] = []

const cityUniforms = {
  cityLight: { value: lightTarget.texture as THREE.Texture },
  cityShade: { value: new THREE.DataTexture(new Uint8Array(1), 1, 1, THREE.RedFormat) as THREE.Texture },
  cityInverse: { value: new THREE.Matrix4() },
  cityBounds: { value: new THREE.Vector3(BOUNDS.x, BOUNDS.z + BOUNDS.size, BOUNDS.size) },
  cityLightStrength: { value: LIGHT_STRENGTH },
  cityLightReach: { value: LIGHT_REACH },
  shadeTop: { value: SHADE_TOP },
  shadeStrength: { value: SHADE_STRENGTH },
  shadeRange: { value: SHADE_RANGE }
}
cityUniforms.cityShade.value.needsUpdate = true

const glowsFor = (count: number) => {
  if (!glowMesh || glowMesh.instanceMatrix.count < count) {
    glowMesh?.removeFromParent()
    glowMesh?.dispose()
    glowMesh = new THREE.InstancedMesh(glowQuad, glowMaterial, count)
    glowMesh.frustumCulled = false
    lightScene.add(glowMesh)
  }
  return glowMesh
}

const paintCityLight = (renderer = painter) => {
  painter = renderer
  if (!renderer) {
    return
  }
  const shining = [...lamps, ...signals, ...windows].filter(({ color }) => color.getHex() > 0)
  const glows = glowsFor(lamps.length + signals.length + windows.length)
  shining.forEach(({ position, color, radius }, i) => {
    glows.setMatrixAt(i, placed.makeScale(radius, radius, 1).setPosition(position.x, -position.z, 0))
    glows.setColorAt(i, color)
  })
  glows.count = shining.length
  glows.instanceMatrix.needsUpdate = true
  if (glows.instanceColor) {
    glows.instanceColor.needsUpdate = true
  }

  const target = renderer.getRenderTarget()
  const clearColor = renderer.getClearColor(new THREE.Color())
  const clearAlpha = renderer.getClearAlpha()
  const shadows = renderer.shadowMap.needsUpdate
  renderer.setRenderTarget(lightTarget)
  renderer.setClearColor(0x000000, 1)
  renderer.clear()
  renderer.render(lightScene, lightCamera)
  renderer.setRenderTarget(target)
  renderer.setClearColor(clearColor, clearAlpha)
  renderer.shadowMap.needsUpdate = shadows
}

const followCity = (city: THREE.Object3D) => () => {
  cityUniforms.cityInverse.value.copy(city.matrixWorld).invert()
}

const heightMaterial = () => new THREE.ShaderMaterial({
  uniforms: {
    top: { value: SHADE_TOP },
    height: { value: SHADE_CAMERA }
  },
  vertexShader: `varying float vDepth;
void main() {
  vec4 view = modelViewMatrix * vec4(position, 1.0);
  vDepth = view.z;
  gl_Position = projectionMatrix * view;
}`,
  fragmentShader: `uniform float top;
uniform float height;
varying float vDepth;
void main() {
  gl_FragColor = vec4(vec3(clamp((height + vDepth) / top, 0.0, 1.0)), 1.0);
}`,
  side: THREE.DoubleSide
})

const blur = (source: Float32Array, size: number, radius: number) => {
  const line = new Float32Array(size)
  const pass = (at: (i: number, j: number) => number) => {
    for (let i = 0; i < size; i++) {
      let sum = 0
      for (let j = -radius; j <= radius; j++) {
        sum += source[at(i, THREE.MathUtils.clamp(j, 0, size - 1))]
      }
      for (let j = 0; j < size; j++) {
        line[j] = sum / (radius * 2 + 1)
        sum += source[at(i, Math.min(j + radius + 1, size - 1))] - source[at(i, Math.max(j - radius, 0))]
      }
      for (let j = 0; j < size; j++) {
        source[at(i, j)] = line[j]
      }
    }
  }
  pass((row, column) => row * size + column)
  pass((column, row) => row * size + column)
}

const isShadeCaster = (child: THREE.Object3D) =>
  child instanceof THREE.Mesh && child.material instanceof THREE.MeshStandardMaterial && !/WHEEL|^BODY|^Body/.test(child.name)

const bakeCityShade = (renderer: THREE.WebGLRenderer, city: THREE.Object3D) => {
  const hidden: THREE.Object3D[] = []
  city.traverse(child => {
    if (child.visible && (child instanceof THREE.Mesh || child instanceof THREE.Sprite || child instanceof THREE.Points) && !isShadeCaster(child)) {
      child.visible = false
      hidden.push(child)
    }
  })

  const half = BOUNDS.size / 2
  const camera = new THREE.OrthographicCamera(-half, half, half, -half, 0, SHADE_CAMERA + 10)
  camera.rotation.x = -Math.PI / 2
  camera.position.set(BOUNDS.x + half, SHADE_CAMERA, BOUNDS.z + half)

  const parent = city.parent
  const scene = new THREE.Scene()
  scene.overrideMaterial = heightMaterial()
  scene.add(city, camera)

  const target = new THREE.WebGLRenderTarget(SHADE_SIZE, SHADE_SIZE)
  const shadows = renderer.shadowMap.needsUpdate
  renderer.shadowMap.needsUpdate = false
  renderer.setRenderTarget(target)
  renderer.setClearColor(0x000000, 1)
  renderer.clear()
  renderer.render(scene, camera)
  renderer.setRenderTarget(null)
  renderer.shadowMap.needsUpdate = shadows

  const pixels = new Uint8Array(SHADE_SIZE * SHADE_SIZE * 4)
  renderer.readRenderTargetPixels(target, 0, 0, SHADE_SIZE, SHADE_SIZE, pixels)
  target.dispose()
  scene.overrideMaterial.dispose()
  parent?.add(city)
  hidden.forEach(child => child.visible = true)

  const heights = Float32Array.from({ length: SHADE_SIZE * SHADE_SIZE }, (_, i) => pixels[i * 4])
  for (let i = 0; i < SHADE_PASSES; i++) {
    blur(heights, SHADE_SIZE, SHADE_BLUR)
  }
  const shade = new THREE.DataTexture(Uint8Array.from(heights), SHADE_SIZE, SHADE_SIZE, THREE.RedFormat)
  shade.magFilter = THREE.LinearFilter
  shade.minFilter = THREE.LinearFilter
  shade.needsUpdate = true
  cityUniforms.cityShade.value = shade
}

const cityVertex = `uniform mat4 cityInverse;
varying vec3 vCity;
varying float vCityUp;`

const cityPosition = `mat4 toCity = cityInverse * modelMatrix;
vCity = (toCity * vec4(transformed, 1.0)).xyz;
vCityUp = normalize(mat3(toCity) * objectNormal).y;`

const cityFragment = `uniform sampler2D cityLight;
uniform sampler2D cityShade;
uniform vec3 cityBounds;
uniform float cityLightStrength;
uniform vec2 cityLightReach;
uniform float shadeTop;
uniform float shadeStrength;
uniform float shadeRange;
varying vec3 vCity;
varying float vCityUp;`

const cityLighting = `vec2 cityUv = vec2(vCity.x - cityBounds.x, cityBounds.y - vCity.z) / cityBounds.z;
float around = texture2D(cityShade, cityUv).r * shadeTop;
float occlusion = 1.0 - shadeStrength * smoothstep(0.0, shadeRange, around - vCity.y);
reflectedLight.indirectDiffuse *= occlusion;
reflectedLight.indirectSpecular *= occlusion;
float reach = (1.0 - smoothstep(cityLightReach.x, cityLightReach.y, vCity.y)) * mix(0.4, 1.0, max(vCityUp, 0.0));
reflectedLight.indirectDiffuse += diffuseColor.rgb * texture2D(cityLight, cityUv).rgb * cityLightStrength * reach * mix(1.0, occlusion, 0.5);`

const lightUpShader = (shader: THREE.WebGLProgramParametersWithUniforms) => {
  Object.assign(shader.uniforms, cityUniforms)
  shader.vertexShader = shader.vertexShader
    .replace('#include <common>', `#include <common>
${cityVertex}`)
    .replace('#include <begin_vertex>', `#include <begin_vertex>
${cityPosition}`)
  shader.fragmentShader = shader.fragmentShader
    .replace('#include <common>', `#include <common>
${cityFragment}`)
    .replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
${cityLighting}`)
}

export { lamps, signals, windows, paintCityLight, followCity, bakeCityShade, lightUpShader, type Glow }
