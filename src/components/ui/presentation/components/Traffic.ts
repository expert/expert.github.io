import * as THREE from 'three'
import { readPixels, matches, type Rgb } from './CityLights'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { Halo, beamTexture, glowTexture } from './Glow'
import { signals as signalGlows, paintCityLight, type Glow } from './Lightmap'

type Car = {
  body: THREE.Group
  axis: 'x' | 'z'
  direction: number
  street: number
  lane: number
  start: number
  speed: number
  ends: [number, number]
  yaw: number
}

type Pose = {
  along: number
  across: number
  forward: number
  aside: number
}

type Head = {
  lit: THREE.Vector3
  glow: Glow
  shift: number
}

type Signal = {
  offset: number
  heads: Head[]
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
const TILE = 18
const TURN_MARGIN = 2
const LANE_REACH = 8
const CAR_REACH = 4
const SPEED = [4.5, 7.5]

const BULBS: Rgb[][] = [[[0xc6, 0x00, 0x00]], [[0xff, 0xad, 0x00]], [[0x00, 0xc0, 0x46]]]
const CYCLE = 10
const SIGNAL_COLORS = [
  new THREE.Color(0xff2a1a).multiplyScalar(1.6),
  new THREE.Color(0xffa31a).multiplyScalar(1.5),
  new THREE.Color(0x29ff78).multiplyScalar(1.3)
]
const SIGNAL_HALOS = [0xff3a22, 0xffa020, 0x30ff80].map(color => new THREE.Color(color))
const GLARE_SIZE = 1.15
const GLARE_LIFT = 0.06
const SIGNAL_GLOW = 0.35
const SIGNAL_GLOW_REACH = 6
const SIGNAL_GLOW_AHEAD = 3
const BULB_REACH = 0.7
const HEAD_FACING = 0.8

const HEADLIGHT = 0xfff2d6
const TAILLIGHT = 0xff2a20
const BEAM = new THREE.Color(0xfff0cc).multiplyScalar(0.45)
const BEAM_LENGTH = 14

const laneShare = (street: number, side: number) => THREE.MathUtils.euclideanModulo(street * 0.37 + side * 0.21, 1)

const isCar = (mesh: THREE.Mesh) => /WHEEL|^BODY\d|^Body_/.test(mesh.name)
const isTrafficLight = (mesh: THREE.Mesh) => mesh.name.startsWith('TRAFFIC_LIGHT')
const isRoad = (mesh: THREE.Mesh) => /^(Road|Straight_Road|OPEN_ROAD|Walking_Road|Not_Walking_Road)/.test(mesh.name)

const cellOf = (along: number, across: number, axis: 'x' | 'z') => {
  const [x, z] = axis === 'x' ? [along, across] : [across, along]
  return `${Math.round(x / TILE)},${Math.round(z / TILE)}`
}

const roadCells = (meshes: THREE.Mesh[], parent: THREE.Object3D) => new Set(meshes.filter(isRoad).map(mesh => {
  const center = parent.worldToLocal(centerOf(mesh))
  return cellOf(center.x, center.z, 'x')
}))

const roadReach = (cells: Set<string>, axis: 'x' | 'z', along: number, street: number, radius: number): [number, number] => {
  const hasRoad = (tile: number) => cells.has(cellOf(tile * TILE, street, axis))
  const tile = Math.round(along / TILE)
  let [low, high] = [tile, tile]
  while (hasRoad(low - 1)) low--
  while (hasRoad(high + 1)) high++
  const inset = radius + TURN_MARGIN
  return [(low - 0.5) * TILE + inset, (high + 0.5) * TILE - inset]
}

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

const signalMaterial = (source: THREE.MeshStandardMaterial, mask: THREE.Texture, lits: THREE.Vector3[]) => {
  const material = source.clone()
  material.emissive.set(0xffffff)
  material.emissiveMap = mask
  material.onBeforeCompile = (shader) => {
    shader.uniforms.lit = { value: lits }
    shader.uniforms.signalColors = { value: SIGNAL_COLORS }
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `#include <common>
attribute float signal;
uniform vec3 lit[${lits.length}];
varying vec3 vLit;`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>
vLit = lit[int(signal)];`)
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>
varying vec3 vLit;
uniform vec3 signalColors[3];`)
      .replace('#include <emissivemap_fragment>', `vec3 bulbs = texture2D(emissiveMap, vEmissiveMapUv).rgb;
diffuseColor.rgb *= 1.0 - 0.75 * dot(bulbs, vec3(1.0) - vLit);
totalEmissiveRadiance = signalColors[0] * bulbs.r * vLit.x + signalColors[1] * bulbs.g * vLit.y + signalColors[2] * bulbs.b * vLit.z;`)
  }
  return material
}

const glareMaterial = (lits: THREE.Vector3[]) => new THREE.ShaderMaterial({
  uniforms: {
    map: { value: glowTexture() },
    lit: { value: lits },
    colors: { value: SIGNAL_HALOS }
  },
  vertexShader: `attribute float signal;
attribute float channel;
uniform vec3 lit[${lits.length}];
uniform vec3 colors[3];
varying vec2 vUv;
varying vec3 vColor;
void main() {
  vec3 state = lit[int(signal)];
  float on = channel < 0.5 ? state.x : channel < 1.5 ? state.y : state.z;
  vec4 world = modelMatrix * vec4(position, 1.0);
  float toward = dot(normalize(mat3(modelMatrix) * normal), normalize(cameraPosition - world.xyz));
  vColor = colors[int(channel)] * on * smoothstep(0.0, 0.5, toward);
  vUv = uv;
  gl_Position = projectionMatrix * viewMatrix * world;
}`,
  fragmentShader: `uniform sampler2D map;
varying vec2 vUv;
varying vec3 vColor;
void main() {
  gl_FragColor = vec4(vColor * texture2D(map, vUv).r, 1.0);
}`,
  transparent: true,
  depthWrite: false,
  blending: THREE.AdditiveBlending
})

const withValue = (geometry: THREE.BufferGeometry, name: string, value: number) => {
  const count = geometry.getAttribute('position').count
  geometry.setAttribute(name, new THREE.Float32BufferAttribute(new Float32Array(count).fill(value), 1))
  return geometry
}

const Glare = (bulb: Bulb, signal: number, toCity: THREE.Matrix4) => {
  const place = new THREE.Matrix4().compose(
    bulb.position.clone().addScaledVector(bulb.normal, GLARE_LIFT),
    new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), bulb.normal),
    new THREE.Vector3(1, 1, 1)
  )
  const geometry = new THREE.PlaneGeometry(GLARE_SIZE, GLARE_SIZE).applyMatrix4(toCity.clone().multiply(place))
  return withValue(withValue(geometry, 'signal', signal), 'channel', bulb.channel)
}

const headsOf = (bulbs: Bulb[]) => bulbs.reduce<Bulb[][]>((heads, bulb) => {
  const head = heads.find(([first]) => first.normal.dot(bulb.normal) > HEAD_FACING)
  if (head) {
    head.push(bulb)
  } else {
    heads.push([bulb])
  }
  return heads
}, [])

const SignalGlow = (bulbs: Bulb[], toCity: THREE.Matrix4): Glow => {
  const position = bulbs.reduce((sum, bulb) => sum.add(bulb.position), new THREE.Vector3())
    .divideScalar(Math.max(bulbs.length, 1))
    .applyMatrix4(toCity)
  const ahead = bulbs.reduce((sum, bulb) => sum.add(bulb.normal), new THREE.Vector3())
    .transformDirection(toCity)
    .setY(0)
    .normalize()
  return { position: position.addScaledVector(ahead, SIGNAL_GLOW_AHEAD), color: new THREE.Color(0x000000), radius: SIGNAL_GLOW_REACH }
}

const tint = new THREE.Color()

const tintGlow = ({ glow, lit }: Head) => {
  glow.color.setRGB(0, 0, 0)
  SIGNAL_HALOS.forEach((color, channel) => glow.color.add(tint.copy(color).multiplyScalar(lit.getComponent(channel) * SIGNAL_GLOW)))
}

const withHeads = (geometry: THREE.BufferGeometry, index: number, heads: Bulb[][]) => {
  const normal = geometry.getAttribute('normal')
  const facing = new THREE.Vector3()
  const values = Float32Array.from({ length: normal.count }, (_, vertex) => {
    facing.fromBufferAttribute(normal, vertex)
    const head = heads.reduce((best, [bulb], i) => bulb.normal.dot(facing) > heads[best][0].normal.dot(facing) ? i : best, 0)
    return index * 2 + Math.min(head, 1)
  })
  geometry.setAttribute('signal', new THREE.BufferAttribute(values, 1))
  return geometry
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

const centerOf = (mesh: THREE.Mesh) => new THREE.Box3().setFromObject(mesh).getCenter(new THREE.Vector3())

const byCar = (meshes: THREE.Mesh[], parent: THREE.Object3D) => meshes.reduce<{ center: THREE.Vector3, parts: THREE.Mesh[] }[]>((groups, mesh) => {
  const center = parent.worldToLocal(centerOf(mesh))
  const group = groups.find(group => group.center.distanceTo(center) < CAR_REACH)
  if (group) {
    group.parts.push(mesh)
  } else {
    groups.push({ center, parts: [mesh] })
  }
  return groups
}, [])

const Car = (parts: THREE.Mesh[], parent: THREE.Object3D, cells: Set<string>, beam: THREE.Material): Car | undefined => {
  const box = parts.reduce((box, part) => box.union(new THREE.Box3().setFromObject(part)), new THREE.Box3())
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
  parts.forEach(part => body.attach(part))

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

  const lane = center[across] - street
  const ends = roadReach(cells, axis, center[axis], street, Math.abs(lane))
  const first = direction > 0 ? ends[0] : ends[1]

  return {
    body,
    axis,
    direction,
    street,
    lane,
    start: THREE.MathUtils.clamp(direction * (center[axis] - first), 0, ends[1] - ends[0]),
    speed: THREE.MathUtils.lerp(SPEED[0], SPEED[1], laneShare(street, 0)),
    ends,
    yaw: Math.atan2(forward.x, forward.z)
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
  const cells = roadCells(meshes, city)
  byCar(meshes.filter(isCar), city).forEach(({ parts }) => {
    const car = Car(parts, city, cells, beam)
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
  const fromCity = city.matrixWorld.clone().invert()
  const glares: THREE.BufferGeometry[] = []
  lights.forEach((mesh, index) => {
    const toCity = fromCity.clone().multiply(mesh.matrixWorld)
    const position = new THREE.Vector3().setFromMatrixPosition(toCity)
    const heads = headsOf(bulbsOf(mesh, mask)).slice(0, 2)
    const signal = {
      offset: (index % 2) * CYCLE / 2 + Math.abs(position.x + position.z) % 3,
      heads: heads.map((head, i) => ({ lit: new THREE.Vector3(), glow: SignalGlow(head, toCity), shift: i * CYCLE / 2 }))
    }
    mesh.geometry = withHeads(mesh.geometry.clone(), index, heads)
    heads.forEach((head, i) => head.forEach(bulb => glares.push(Glare(bulb, index * 2 + i, toCity))))
    signals.push(signal)
    signalGlows.push(...signal.heads.map(({ glow }) => glow))
  })

  const dark = new THREE.Vector3()
  const lits = signals.flatMap(({ heads }) => [heads[0]?.lit ?? dark, (heads[1] ?? heads[0])?.lit ?? dark])
  const material = signalMaterial(source, mask, lits)
  lights.forEach(mesh => mesh.material = material)
  city.add(new THREE.Mesh(mergeGeometries(glares), glareMaterial(lits)))
}

const phaseOf = (seconds: number) => {
  const t = seconds % CYCLE
  if (t < 4) return [0, 0, 1]
  if (t < 5) return [0, 1, 0]
  if (t < 9.4) return [1, 0, 0]
  return [1, 1, 0]
}

const pose: Pose = { along: 0, across: 0, forward: 0, aside: 0 }
const phase = new THREE.Vector3()

const poseOf = ({ direction, street, lane, ends }: Car, travelled: number) => {
  const span = ends[1] - ends[0]
  const radius = Math.max(Math.abs(lane), 1)
  const turn = Math.PI * radius
  const first = direction > 0 ? ends[0] : ends[1]
  const last = direction > 0 ? ends[1] : ends[0]
  const distance = THREE.MathUtils.euclideanModulo(travelled, 2 * (span + turn))

  if (distance < span) {
    return Object.assign(pose, { along: first + direction * distance, across: street + lane, forward: direction, aside: 0 })
  }
  if (distance < span + turn) {
    const angle = (distance - span) / radius
    return Object.assign(pose, {
      along: last + direction * radius * Math.sin(angle),
      across: street + lane * Math.cos(angle),
      forward: direction * Math.cos(angle),
      aside: -Math.sign(lane) * Math.sin(angle)
    })
  }
  if (distance < 2 * span + turn) {
    return Object.assign(pose, { along: last - direction * (distance - span - turn), across: street - lane, forward: -direction, aside: 0 })
  }
  const angle = (distance - 2 * span - turn) / radius
  return Object.assign(pose, {
    along: first - direction * radius * Math.sin(angle),
    across: street - lane * Math.cos(angle),
    forward: -direction * Math.cos(angle),
    aside: Math.sign(lane) * Math.sin(angle)
  })
}

const placeCar = (car: Car, seconds: number) => {
  const { along, across, forward, aside } = poseOf(car, car.start + car.speed * seconds)
  const isAlongX = car.axis === 'x'
  car.body.position.x = isAlongX ? along : across
  car.body.position.z = isAlongX ? across : along
  car.body.rotation.y = Math.atan2(isAlongX ? forward : aside, isAlongX ? aside : forward) - car.yaw
}

export const animateTraffic = (time: number) => {
  const seconds = time / 1000
  for (const car of cars) {
    placeCar(car, seconds)
  }
  let changed = false
  for (const { offset, heads } of signals) {
    for (const head of heads) {
      phase.fromArray(phaseOf(seconds + offset + head.shift))
      if (!phase.equals(head.lit)) {
        head.lit.copy(phase)
        tintGlow(head)
        changed = true
      }
    }
  }
  if (changed) {
    paintCityLight()
  }
}
