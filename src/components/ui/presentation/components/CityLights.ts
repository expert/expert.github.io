import * as THREE from 'three'
import { lamps, windows as windowGlows, paintCityLight, followCity, lightUpShader, type Glow } from './Lightmap'

type Rgb = [number, number, number]
type Pixels = { data: Uint8ClampedArray, width: number, height: number }
type UvTest = (u: number, v: number) => boolean
type GlowMask = { texture: THREE.Texture, isWindow: UvTest, isSign: UvTest }
type Pane = { seed: number, center: THREE.Vector3, normal: THREE.Vector3 }
type Spill = { seed: number, strength: number, lit: boolean, glow: Glow }

const WINDOW_COLORS: Rgb[] = [[0x4c, 0x87, 0xc9], [0x26, 0x64, 0xac]]
const HOSPITAL_CROSS_COLORS: Rgb[] = [[0xc6, 0x00, 0x00]]
const LAMP_COLORS: Rgb[] = [[0xff, 0xad, 0x00]]

const WINDOW_WARM = new THREE.Color(0xffb15e).multiplyScalar(1.25)
const WINDOW_COOL = new THREE.Color(0xb4d4ff).multiplyScalar(1.05)
const HOSPITAL_CROSS = new THREE.Color(0xff3b30).multiplyScalar(1.15)
const LAMP = new THREE.Color(0xffd08a).multiplyScalar(2)
const LAMP_LIGHT = new THREE.Color(0xffb866)
const LAMP_REACH = 15
const SCHOOL_SIGN = new THREE.Color(0xffd27a).multiplyScalar(0.95)
const SCHOOL_LETTERS = new THREE.Box3(new THREE.Vector3(7, 18.3, -5.5), new THREE.Vector3(8, 21.7, 5.5))
const WINDOWS_LIT = 0.7
const GLASS = { roughness: 0.12, metalness: 0.35 }
const MATTE = 0.85
const GRASS = 1
const SHEEN = 0.55
const PANE_GAP = 2
const WINDOW_PERIOD = 45
const WINDOW_SPILL = 0.4
const WINDOW_SPILL_REACH = 6
const WINDOW_SPILL_AHEAD = 0.6
const WINDOW_SPILL_FADE = 0.6
const WINDOW_SPILL_HEIGHT = 10
const WINDOW_CHECK = 0.5

const isVehicle = (mesh: THREE.Object3D) => /WHEEL|^BODY|^Body/.test(mesh.name)
const isHospital = (mesh: THREE.Object3D) => mesh.name.startsWith('HOSPITAL')
const isStreetLamp = (mesh: THREE.Object3D) => mesh.name.startsWith('LIGHT_STREET')
const isTennisCourt = (mesh: THREE.Object3D) => mesh.name.startsWith('TENNIS')
const isSchool = (mesh: THREE.Object3D) => mesh.name.startsWith('SCHOOL')

const readPixels = (image: CanvasImageSource & { width: number, height: number }): Pixels => {
  const canvas = document.createElement('canvas')
  canvas.width = image.width
  canvas.height = image.height
  const context = canvas.getContext('2d', { willReadFrequently: true })!
  context.drawImage(image, 0, 0)
  const { data } = context.getImageData(0, 0, image.width, image.height)
  return { data, width: image.width, height: image.height }
}

const matches = (data: Uint8ClampedArray, offset: number, colors: Rgb[]) =>
  colors.some(color => color.every((channel, i) => Math.abs(data[offset + i] - channel) < 14))

const isGreen = (data: Uint8ClampedArray, offset: number) =>
  data[offset + 1] > data[offset] + 12 && data[offset + 1] > data[offset + 2] + 12

const surfaceMap = (atlas: Pixels, windows: Rgb[]) => {
  const surface = new Uint8Array(atlas.data.length)
  for (let offset = 0; offset < surface.length; offset += 4) {
    const isGlass = matches(atlas.data, offset, windows)
    const isGrass = isGreen(atlas.data, offset)
    surface[offset] = isGlass || isGrass ? 0 : 255
    surface[offset + 1] = 255 * (isGlass ? GLASS.roughness : isGrass ? GRASS : MATTE)
    surface[offset + 2] = isGlass ? 255 * GLASS.metalness : 0
    surface[offset + 3] = 255
  }
  const texture = new THREE.DataTexture(surface, atlas.width, atlas.height)
  texture.magFilter = THREE.NearestFilter
  texture.minFilter = THREE.NearestFilter
  texture.needsUpdate = true
  return texture
}

const glowMask = (atlas: Pixels, windows: Rgb[], signs: Rgb[]): GlowMask => {
  const mask = new Uint8Array(atlas.data.length)
  for (let offset = 0; offset < mask.length; offset += 4) {
    mask[offset] = matches(atlas.data, offset, windows) ? 255 : 0
    mask[offset + 1] = matches(atlas.data, offset, signs) ? 255 : 0
    mask[offset + 3] = 255
  }

  const texture = new THREE.DataTexture(mask, atlas.width, atlas.height)
  texture.magFilter = THREE.NearestFilter
  texture.minFilter = THREE.NearestFilter
  texture.needsUpdate = true

  const pixelAt = (u: number, v: number) => {
    const x = THREE.MathUtils.clamp(Math.floor(u * atlas.width), 0, atlas.width - 1)
    const y = THREE.MathUtils.clamp(Math.floor(v * atlas.height), 0, atlas.height - 1)
    return (y * atlas.width + x) * 4
  }

  return {
    texture,
    isWindow: (u, v) => mask[pixelAt(u, v)] > 0,
    isSign: (u, v) => mask[pixelAt(u, v) + 1] > 0
  }
}

const joinPanes = (
  geometry: THREE.BufferGeometry,
  panes: number[],
  root: (vertex: number) => number,
  groups: number[]
) => {
  const position = geometry.getAttribute('position')
  const centers = new Map<number, { sum: THREE.Vector3, count: number }>()
  for (const vertex of new Set(panes)) {
    const group = root(vertex)
    const center = centers.get(group) ?? { sum: new THREE.Vector3(), count: 0 }
    center.sum.add(new THREE.Vector3().fromBufferAttribute(position, vertex))
    center.count++
    centers.set(group, center)
  }
  const points = [...centers].map(([group, { sum, count }]) => ({ group, center: sum.divideScalar(count) }))
  points.forEach((pane, i) => {
    for (const other of points.slice(i + 1)) {
      if (pane.center.distanceTo(other.center) < PANE_GAP) {
        groups[root(other.group)] = root(pane.group)
      }
    }
  })
}

const assignWindowSeeds = (geometry: THREE.BufferGeometry, isWindow: UvTest) => {
  const uv = geometry.getAttribute('uv')
  const corners = geometry.index ? geometry.index.array : Array.from({ length: uv.count }, (_, i) => i)
  const groups = Array.from({ length: uv.count }, (_, i) => i)
  const root = (vertex: number): number => {
    while (groups[vertex] !== vertex) {
      groups[vertex] = groups[groups[vertex]]
      vertex = groups[vertex]
    }
    return vertex
  }

  const position = geometry.getAttribute('position')
  const touching = new Map<string, number>()
  const touch = (vertex: number) => {
    const key = [position.getX(vertex), position.getY(vertex), position.getZ(vertex)].map(value => value.toFixed(2)).join()
    const other = touching.get(key)
    if (other === undefined) {
      touching.set(key, vertex)
    } else {
      groups[root(vertex)] = root(other)
    }
  }

  const panes: number[] = []
  for (let i = 0; i < corners.length; i += 3) {
    const [a, b, c] = [corners[i], corners[i + 1], corners[i + 2]]
    if (isWindow(uv.getX(a), uv.getY(a))) {
      groups[root(b)] = root(a)
      groups[root(c)] = root(a)
      panes.push(a, b, c)
      touch(a)
      touch(b)
      touch(c)
    }
  }
  joinPanes(geometry, panes, root, groups)

  const seedOf = new Map<number, number>()
  const seeds = Float32Array.from(groups, (_, vertex) => {
    const group = root(vertex)
    if (!seedOf.has(group)) {
      seedOf.set(group, Math.random())
    }
    return seedOf.get(group)!
  })
  geometry.setAttribute('glowSeed', new THREE.BufferAttribute(seeds, 1))

  const triangle = new THREE.Triangle()
  const normal = new THREE.Vector3()
  const found = new Map<number, Pane & { count: number }>()
  for (let i = 0; i < panes.length; i += 3) {
    const group = root(panes[i])
    const pane = found.get(group) ?? { seed: seeds[panes[i]], center: new THREE.Vector3(), normal: new THREE.Vector3(), count: 0 }
    triangle.setFromAttributeAndIndices(position, panes[i], panes[i + 1], panes[i + 2])
    pane.center.add(triangle.getMidpoint(new THREE.Vector3()))
    pane.normal.add(triangle.getNormal(normal))
    pane.count++
    found.set(group, pane)
  }
  return [...found.values()].map(({ seed, center, normal, count }) => ({ seed, center: center.divideScalar(count), normal: normal.normalize() }))
}

const panesOf = new WeakMap<THREE.BufferGeometry, Pane[]>()

const windowPanes = (geometry: THREE.BufferGeometry, isWindow: UvTest) => {
  if (!panesOf.has(geometry)) {
    panesOf.set(geometry, assignWindowSeeds(geometry, isWindow))
  }
  return panesOf.get(geometry)!
}

const isWindowLit = (seed: number, seconds: number) =>
  THREE.MathUtils.euclideanModulo(seed * 5.3 + Math.floor(seconds / WINDOW_PERIOD + seed * 97) * 0.618034, 1) >= 1 - WINDOWS_LIT

const windowColor = (seed: number) => (THREE.MathUtils.euclideanModulo(seed * 7.31, 1) >= 0.88 ? WINDOW_COOL : WINDOW_WARM)
  .clone()
  .multiplyScalar(THREE.MathUtils.lerp(0.5, 1, THREE.MathUtils.euclideanModulo(seed * 13.7, 1)) * WINDOW_SPILL)

const spills: Spill[] = []
const windowTime = { value: 0 }
let checked = -Infinity

const Spill = ({ seed, center, normal }: Pane, toCity: THREE.Matrix4): Spill | undefined => {
  const position = center.clone().applyMatrix4(toCity)
  const facing = normal.clone().transformDirection(toCity)
  if (position.y > WINDOW_SPILL_HEIGHT || Math.abs(facing.y) > 0.5) {
    return
  }
  facing.setY(0).normalize()
  const glow = { position: position.addScaledVector(facing, WINDOW_SPILL_AHEAD), color: new THREE.Color(0x000000), radius: WINDOW_SPILL_REACH }
  windowGlows.push(glow)
  return { seed, strength: 1 - glow.position.y / WINDOW_SPILL_HEIGHT * WINDOW_SPILL_FADE, lit: false, glow }
}

const glowMaterial = (source: THREE.MeshStandardMaterial, mask: GlowMask, signColor: THREE.Color, surface: THREE.Texture) => {
  const material = source.clone()
  material.emissive.set(0xffffff)
  material.emissiveMap = mask.texture
  material.roughness = 1
  material.metalness = 1
  material.roughnessMap = surface
  material.metalnessMap = surface
  material.onBeforeCompile = (shader) => {
    lightUpShader(shader)
    shader.uniforms.sheen = { value: SHEEN }
    shader.uniforms.windowWarm = { value: WINDOW_WARM }
    shader.uniforms.windowCool = { value: WINDOW_COOL }
    shader.uniforms.windowsLit = { value: WINDOWS_LIT }
    shader.uniforms.windowTime = windowTime
    shader.uniforms.windowPeriod = { value: WINDOW_PERIOD }
    shader.uniforms.signColor = { value: signColor }

    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `#include <common>
attribute float glowSeed;
varying float vGlowSeed;`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>
vGlowSeed = glowSeed;`)

    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>
uniform vec3 windowWarm;
uniform vec3 windowCool;
uniform vec3 signColor;
uniform float windowsLit;
uniform float windowTime;
uniform float windowPeriod;
uniform float sheen;
varying float vGlowSeed;`)
      .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
float shiny = texture2D(roughnessMap, vRoughnessMapUv).r * smoothstep(0.7, 0.95, vCityUp);
roughnessFactor = mix(roughnessFactor, sheen, shiny);`)
      .replace('#include <emissivemap_fragment>', `vec4 glowMask = texture2D(emissiveMap, vEmissiveMapUv);
float lit = step(1.0 - windowsLit, fract(vGlowSeed * 5.3 + floor(windowTime / windowPeriod + vGlowSeed * 97.0) * 0.618034));
vec3 windowColor = mix(windowWarm, windowCool, step(0.88, fract(vGlowSeed * 7.31)));
windowColor *= mix(0.5, 1.0, fract(vGlowSeed * 13.7));
totalEmissiveRadiance = windowColor * lit * glowMask.r + signColor * glowMask.g;`)
  }
  return material
}

const glowCenter = (mesh: THREE.Mesh, isGlowing: UvTest) => {
  const uv = mesh.geometry.getAttribute('uv')
  const position = mesh.geometry.getAttribute('position')
  const center = new THREE.Vector3()
  let count = 0
  for (let i = 0; i < uv.count; i++) {
    if (isGlowing(uv.getX(i), uv.getY(i))) {
      center.add(new THREE.Vector3().fromBufferAttribute(position, i))
      count++
    }
  }
  return center.divideScalar(Math.max(count, 1)).applyMatrix4(mesh.matrixWorld)
}

const SchoolSign = (school: THREE.Mesh) => {
  const source = school.geometry.toNonIndexed()
  const position = source.getAttribute('position')
  const triangle = new THREE.Triangle()
  const center = new THREE.Vector3()
  const letters: number[] = []
  for (let i = 0; i < position.count; i += 3) {
    triangle.setFromAttributeAndIndices(position, i, i + 1, i + 2)
    if (SCHOOL_LETTERS.containsPoint(triangle.getMidpoint(center))) {
      for (let corner = i; corner < i + 3; corner++) {
        letters.push(position.getX(corner) + 0.02, position.getY(corner), position.getZ(corner))
      }
    }
  }
  const geometry = new THREE.BufferGeometry()
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(letters, 3))
  return new THREE.Mesh(geometry, new THREE.MeshBasicMaterial({ color: SCHOOL_SIGN }))
}

const HospitalLight = (hospital: THREE.Mesh, cross: GlowMask, city: THREE.Object3D) => {
  const light = new THREE.PointLight(0xff3030, 420, 40)
  light.position.copy(city.worldToLocal(glowCenter(hospital, cross.isSign))).add(new THREE.Vector3(-6, 0, 0))
  return light
}

const lightUpCity = (city: THREE.Object3D) => {
  city.updateMatrixWorld(true)
  const meshes: THREE.Mesh[] = []
  city.traverse(child => {
    if (child instanceof THREE.Mesh) {
      meshes.push(child)
    }
  })

  const source = meshes[0].material as THREE.MeshStandardMaterial
  const atlas = readPixels(source.map!.image)
  const windows = glowMask(atlas, WINDOW_COLORS, [])
  const hospital = glowMask(atlas, WINDOW_COLORS, HOSPITAL_CROSS_COLORS)
  const lampMask = glowMask(atlas, [], LAMP_COLORS)
  const surface = surfaceMap(atlas, WINDOW_COLORS)

  const buildingMaterial = glowMaterial(source, windows, new THREE.Color(0x000000), surface)
  const hospitalMaterial = glowMaterial(source, hospital, HOSPITAL_CROSS, surface)
  const lampMaterial = glowMaterial(source, lampMask, LAMP, surface)
  const follow = followCity(city)
  const fromCity = city.matrixWorld.clone().invert()

  meshes
    .filter(mesh => !isVehicle(mesh) && !isTennisCourt(mesh))
    .forEach(mesh => {
      const toCity = fromCity.clone().multiply(mesh.matrixWorld)
      windowPanes(mesh.geometry, windows.isWindow).forEach(pane => {
        const spill = Spill(pane, toCity)
        if (spill) {
          spills.push(spill)
        }
      })
      mesh.onBeforeRender = follow
      if (isHospital(mesh)) {
        mesh.material = hospitalMaterial
        city.add(HospitalLight(mesh, hospital, city))
      } else if (isSchool(mesh)) {
        mesh.material = buildingMaterial
        mesh.add(SchoolSign(mesh))
      } else if (isStreetLamp(mesh)) {
        mesh.material = lampMaterial
        lamps.push({ position: city.worldToLocal(glowCenter(mesh, lampMask.isSign)), color: LAMP_LIGHT, radius: LAMP_REACH })
      } else {
        mesh.material = buildingMaterial
      }
    })

  paintCityLight()
}

const animateCityLights = (time: number) => {
  const seconds = time / 1000
  windowTime.value = seconds
  if (seconds - checked < WINDOW_CHECK) {
    return
  }
  checked = seconds
  let changed = false
  for (const spill of spills) {
    const lit = isWindowLit(spill.seed, seconds)
    if (lit !== spill.lit) {
      spill.lit = lit
      spill.glow.color.copy(lit ? windowColor(spill.seed).multiplyScalar(spill.strength) : new THREE.Color(0x000000))
      changed = true
    }
  }
  if (changed) {
    paintCityLight()
  }
}

export { lightUpCity, animateCityLights, readPixels, matches, type Rgb }
