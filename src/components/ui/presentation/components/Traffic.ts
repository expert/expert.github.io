import * as THREE from 'three'
import { readPixels, matches, type Rgb } from './CityLights'
import { Halo, beamTexture } from './Glow'

type Car = {
  body: THREE.Group
  axis: 'x' | 'z'
  direction: number
  start: number
  speed: number
  range: [number, number]
}

type Signal = {
  lit: THREE.Vector3
  offset: number
}

type Bulb = {
  channel: number
  position: THREE.Vector3
  normal: THREE.Vector3
}

const STREETS = {
  x: [-270, -216, -126, -18, 90, 180],
  z: [-198, -126, -9, 108, 207, 306]
}
const RANGE = { x: [-272, 192] as [number, number], z: [-200, 308] as [number, number] }
const LANE_REACH = 8
const FADE = 24
const SPEED = [4.5, 7.5]

const BULBS: Rgb[][] = [[[0xc6, 0x00, 0x00]], [[0xff, 0xad, 0x00]], [[0x00, 0xc0, 0x46]]]
const CYCLE = 9
const SIGNAL_COLORS = [
  new THREE.Color(0xff2a1a).multiplyScalar(1.6),
  new THREE.Color(0xffa31a).multiplyScalar(1.5),
  new THREE.Color(0x29ff78).multiplyScalar(1.3)
]
const SIGNAL_HALOS = [0xff3a22, 0xffa020, 0x30ff80]
const SIGNAL_HALO_SIZE = 2.4
const BULB_REACH = 0.7

const HEADLIGHT = 0xfff2d6
const TAILLIGHT = 0xff2a20
const BEAM = new THREE.Color(0xfff0cc).multiplyScalar(0.45)
const BEAM_LENGTH = 14

const laneShare = (street: number, side: number) => THREE.MathUtils.euclideanModulo(street * 0.37 + side * 0.21, 1)

const isCar = (mesh: THREE.Mesh) => /WHEEL|^BODY\d|^Body_/.test(mesh.name)
const isTrafficLight = (mesh: THREE.Mesh) => mesh.name.startsWith('TRAFFIC_LIGHT')

const nearest = (values: number[], value: number) =>
  values.reduce((best, candidate) => Math.abs(candidate - value) < Math.abs(best - value) ? candidate : best)

const bulbMask = (atlas: ReturnType<typeof readPixels>) => {
  const mask = new Uint8Array(atlas.data.length)
  for (let offset = 0; offset < mask.length; offset += 4) {
    BULBS.forEach((colors, channel) => {
      mask[offset + channel] = matches(atlas.data, offset, colors) ? 255 : 0
    })
    mask[offset + 3] = 255
  }
  const texture = new THREE.DataTexture(mask, atlas.width, atlas.height)
  texture.magFilter = THREE.NearestFilter
  texture.minFilter = THREE.NearestFilter
  texture.needsUpdate = true
  return texture
}

const signalMaterial = (source: THREE.MeshStandardMaterial, mask: THREE.Texture, lit: THREE.Vector3) => {
  const material = source.clone()
  material.emissive.set(0xffffff)
  material.emissiveMap = mask
  material.onBeforeCompile = (shader) => {
    shader.uniforms.lit = { value: lit }
    shader.uniforms.signalColors = { value: SIGNAL_COLORS }
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>
uniform vec3 lit;
uniform vec3 signalColors[3];`)
      .replace('#include <emissivemap_fragment>', `vec3 bulbs = texture2D(emissiveMap, vEmissiveMapUv).rgb;
diffuseColor.rgb *= 1.0 - 0.75 * dot(bulbs, vec3(1.0) - lit);
totalEmissiveRadiance = signalColors[0] * bulbs.r * lit.x + signalColors[1] * bulbs.g * lit.y + signalColors[2] * bulbs.b * lit.z;`)
  }
  return material
}

const bulbsOf = (mesh: THREE.Mesh, mask: THREE.DataTexture) => {
  const { data, width, height } = mask.image as { data: Uint8Array, width: number, height: number }
  const position = mesh.geometry.getAttribute('position')
  const uv = mesh.geometry.getAttribute('uv')
  const index = mesh.geometry.index
  const corner = (i: number) => index ? index.getX(i) : i
  const count = index ? index.count : position.count
  const triangle = new THREE.Triangle()
  const bulbs: (Bulb & { sum: THREE.Vector3, count: number })[] = []

  for (let i = 0; i < count; i += 3) {
    const [a, b, c] = [corner(i), corner(i + 1), corner(i + 2)]
    const u = (uv.getX(a) + uv.getX(b) + uv.getX(c)) / 3
    const v = (uv.getY(a) + uv.getY(b) + uv.getY(c)) / 3
    const x = THREE.MathUtils.clamp(Math.floor(u * width), 0, width - 1)
    const y = THREE.MathUtils.clamp(Math.floor(v * height), 0, height - 1)
    const channel = [0, 1, 2].find(channel => data[(y * width + x) * 4 + channel] > 0)
    if (channel === undefined) {
      continue
    }
    triangle.setFromAttributeAndIndices(position, a, b, c)
    const center = triangle.getMidpoint(new THREE.Vector3())
    const normal = triangle.getNormal(new THREE.Vector3())
    const bulb = bulbs.find(bulb => bulb.channel === channel && bulb.position.distanceTo(center) < BULB_REACH)
    if (bulb) {
      bulb.sum.add(center)
      bulb.normal.add(normal)
      bulb.count++
      bulb.position.copy(bulb.sum).divideScalar(bulb.count)
    } else {
      bulbs.push({ channel, position: center.clone(), normal, sum: center.clone(), count: 1 })
    }
  }
  bulbs.forEach(bulb => bulb.normal.normalize())
  return bulbs
}

const toCamera = new THREE.Vector3()
const worldNormal = new THREE.Vector3()

const SignalHalo = (mesh: THREE.Mesh, bulb: Bulb, lit: THREE.Vector3) => {
  const halo = Halo(SIGNAL_HALOS[bulb.channel], SIGNAL_HALO_SIZE)
  const material = halo.material as THREE.SpriteMaterial
  halo.position.copy(bulb.position).addScaledVector(bulb.normal, 0.15)
  halo.onBeforeRender = (_renderer, _scene, camera) => {
    worldNormal.copy(bulb.normal).transformDirection(mesh.matrixWorld)
    toCamera.setFromMatrixPosition(camera.matrixWorld).sub(halo.getWorldPosition(new THREE.Vector3())).normalize()
    material.opacity = lit.getComponent(bulb.channel) * THREE.MathUtils.smoothstep(worldNormal.dot(toCamera), 0, 0.5)
  }
  mesh.add(halo)
}

const beamMaterial = () => new THREE.MeshBasicMaterial({
  map: beamTexture(),
  color: BEAM,
  transparent: true,
  depthWrite: false,
  blending: THREE.AdditiveBlending,
  polygonOffset: true,
  polygonOffsetFactor: -2
})

const beamGeometry = (width: number) => new THREE.PlaneGeometry(width, BEAM_LENGTH)
  .rotateX(-Math.PI / 2)
  .rotateY(Math.PI)
  .translate(0, 0, BEAM_LENGTH / 2)

const Car = (mesh: THREE.Mesh, parent: THREE.Object3D, beam: THREE.Material): Car | undefined => {
  const box = new THREE.Box3().setFromObject(mesh)
  const center = parent.worldToLocal(box.getCenter(new THREE.Vector3()))
  const size = box.getSize(new THREE.Vector3()).divideScalar(parent.getWorldScale(new THREE.Vector3()).x)
  const axis = size.z > size.x ? 'z' : 'x'
  const across = axis === 'z' ? 'x' : 'z'
  const street = nearest(STREETS[across], center[across])
  if (Math.abs(street - center[across]) > LANE_REACH) {
    return
  }

  const side = Math.sign(center[across] - street) || 1
  const direction = axis === 'z' ? -side : side
  const length = Math.max(size.x, size.z)
  const width = Math.min(size.x, size.z)

  const body = new THREE.Group()
  body.position.copy(center)
  parent.add(body)
  body.attach(mesh)

  const forward = new THREE.Vector3().setComponent(axis === 'z' ? 2 : 0, direction)
  const sideways = new THREE.Vector3(forward.z, 0, -forward.x)
  const lamp = (along: number, aside: number, height: number) =>
    forward.clone().multiplyScalar(along).addScaledVector(sideways, aside).setY(height - size.y / 2)

  for (const aside of [-0.32, 0.32]) {
    const headlight = Halo(HEADLIGHT, 1.1)
    headlight.position.copy(lamp(length / 2 + 0.05, width * aside, size.y * 0.42))
    const taillight = Halo(TAILLIGHT, 0.7)
    taillight.position.copy(lamp(-length / 2 - 0.05, width * aside, size.y * 0.48))
    body.add(headlight, taillight)
  }

  const pool = new THREE.Mesh(beamGeometry(width * 2.2), beam)
  pool.rotation.y = Math.atan2(forward.x, forward.z)
  pool.position.copy(lamp(length / 2 - 0.3, 0, 0.15))
  body.add(pool)

  return {
    body,
    axis,
    direction,
    start: center[axis],
    speed: THREE.MathUtils.lerp(SPEED[0], SPEED[1], laneShare(street, side)),
    range: RANGE[axis]
  }
}

const cars: Car[] = []
const signals: Signal[] = []

export const initializeTraffic = (city: THREE.Object3D) => {
  city.updateMatrixWorld(true)
  const meshes: THREE.Mesh[] = []
  city.traverse(child => {
    if (child instanceof THREE.Mesh) {
      meshes.push(child)
    }
  })

  const beam = beamMaterial()
  meshes.filter(isCar).forEach(mesh => {
    const car = Car(mesh, city, beam)
    if (car) {
      cars.push(car)
    }
  })

  const lights = meshes.filter(isTrafficLight)
  if (!lights.length) {
    return
  }
  const source = lights[0].material as THREE.MeshStandardMaterial
  const mask = bulbMask(readPixels(source.map!.image))
  lights.forEach((mesh, index) => {
    const position = new THREE.Box3().setFromObject(mesh).getCenter(new THREE.Vector3())
    const signal = { lit: new THREE.Vector3(), offset: (index % 2) * CYCLE / 2 + Math.abs(position.x + position.z) % 3 }
    mesh.material = signalMaterial(mesh.material as THREE.MeshStandardMaterial, mask, signal.lit)
    bulbsOf(mesh, mask).forEach(bulb => SignalHalo(mesh, bulb, signal.lit))
    signals.push(signal)
  })
}

const phaseOf = (seconds: number) => {
  const t = seconds % CYCLE
  if (t < 4) return [0, 0, 1]
  if (t < 5) return [0, 1, 0]
  if (t < 8.4) return [1, 0, 0]
  return [1, 1, 0]
}

export const animateTraffic = (time: number) => {
  const seconds = time / 1000
  for (const car of cars) {
    const [from, to] = car.range
    const travelled = car.start - from + car.direction * car.speed * seconds
    const span = to - from
    const along = from + THREE.MathUtils.euclideanModulo(travelled, span)
    car.body.position[car.axis] = along
    const fade = THREE.MathUtils.smoothstep(along - from, 0, FADE) * THREE.MathUtils.smoothstep(to - along, 0, FADE)
    car.body.scale.setScalar(Math.max(fade, 0.0001))
  }
  for (const signal of signals) {
    signal.lit.fromArray(phaseOf(seconds + signal.offset))
  }
}
