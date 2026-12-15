import * as THREE from 'three'
import { readPixels, matches, lampPoolTexture, type Rgb } from './CityLights'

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

const STREETS = {
  x: [-270, -216, -126, -18, 90, 180],
  z: [-198, -126, -9, 108, 207, 306]
}
const RANGE = { x: [-272, 192] as [number, number], z: [-200, 308] as [number, number] }
const LANE_REACH = 8
const FADE = 10
const SPEED = [4.5, 7.5]

const BULBS: Rgb[][] = [[[0xc6, 0x00, 0x00]], [[0xff, 0xad, 0x00]], [[0x00, 0xc0, 0x46]]]
const CYCLE = 9
const SIGNAL_COLORS = [
  new THREE.Color(0xff2a1a).multiplyScalar(6),
  new THREE.Color(0xffa31a).multiplyScalar(5),
  new THREE.Color(0x29ff78).multiplyScalar(4)
]

const HEADLIGHT = new THREE.Color(0xfff2d6).multiplyScalar(5)
const TAILLIGHT = new THREE.Color(0xff2020).multiplyScalar(3)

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

const glowDot = (color: THREE.Color, radius: number) => new THREE.Mesh(
  new THREE.SphereGeometry(radius, 8, 6),
  new THREE.MeshBasicMaterial({ color })
)

const beamMaterial = () => new THREE.MeshBasicMaterial({
  map: lampPoolTexture(),
  color: new THREE.Color(0xfff0cc).multiplyScalar(0.5),
  transparent: true,
  depthWrite: false,
  blending: THREE.AdditiveBlending
})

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

  for (const aside of [-0.3, 0.3]) {
    const headlight = glowDot(HEADLIGHT, 0.22)
    headlight.position.copy(lamp(length / 2, width * aside, size.y * 0.45))
    const taillight = glowDot(TAILLIGHT, 0.18)
    taillight.position.copy(lamp(-length / 2, width * aside, size.y * 0.5))
    body.add(headlight, taillight)
  }

  const pool = new THREE.Mesh(new THREE.PlaneGeometry(width * 1.6, 11).rotateX(-Math.PI / 2), beam)
  if (axis === 'x') {
    pool.rotation.y = Math.PI / 2
  }
  pool.position.copy(lamp(length / 2 + 5.5, 0, 0.12))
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
