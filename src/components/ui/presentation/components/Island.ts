import * as THREE from 'three'
import seaVertex from '../shaders/sea.vertex.glsl'
import seaFragment from '../shaders/sea.fragment.glsl'
import { descent } from './Globe'
import { HORIZON_COLOR, ZENITH_COLOR, MOON_DIRECTION } from './Night'

type Island = {
  sea: THREE.Mesh<THREE.CircleGeometry, THREE.ShaderMaterial>
  world: THREE.Object3D
}

const PLATE = { min: new THREE.Vector2(-279, -207), max: new THREE.Vector2(189, 315) }
const SEA_LEVEL = -18
const SEA_RADIUS = 2600
const CLIFF_DEPTH = 26
const CLIFF_STEP = 3.5
const CLIFF_ROWS = 16
const FLARE = 12
const ROUGH = 6
const LEDGE = 3
const LEDGE_HEIGHT = 6.5
const SHIFT = 1.6
const SMOOTHING = 36
const SOIL = 1.6
const BOULDERS = 140
const SEA_FROM = 0.55
const SEA_TO = 0.9

const DEEP_COLOR = 0x02060f
const CITY_GLOW = new THREE.Color(0xffa860).multiplyScalar(0.08)
const FOAM_COLOR = new THREE.Color(0xb8c8ff).multiplyScalar(0.55)
const MOON_GLINT = 0xfff1d6

const SOIL_COLOR = new THREE.Color(0x3a3024)
const ROCK_COLOR = new THREE.Color(0x5c5866)
const STRATA_COLOR = new THREE.Color(0x6e6359)
const WET_COLOR = new THREE.Color(0x24242e)

const hash = (x: number, y: number) => {
  const value = Math.sin(x * 127.1 + y * 311.7) * 43758.5453
  return value - Math.floor(value)
}

const noise = (x: number, y: number) => {
  const [cellX, cellY] = [Math.floor(x), Math.floor(y)]
  const [fx, fy] = [x - cellX, y - cellY]
  const [ux, uy] = [fx * fx * (3 - 2 * fx), fy * fy * (3 - 2 * fy)]
  const top = THREE.MathUtils.lerp(hash(cellX, cellY), hash(cellX + 1, cellY), ux)
  const bottom = THREE.MathUtils.lerp(hash(cellX, cellY + 1), hash(cellX + 1, cellY + 1), ux)
  return THREE.MathUtils.lerp(top, bottom, uy) * 2 - 1
}

const coastline = () => {
  const { min, max } = PLATE
  const corners = [min, new THREE.Vector2(max.x, min.y), max, new THREE.Vector2(min.x, max.y)]
  const points: { position: THREE.Vector2, normal: THREE.Vector2, along: number }[] = []
  let along = 0
  corners.forEach((corner, i) => {
    const next = corners[(i + 1) % corners.length]
    const edge = next.clone().sub(corner)
    const steps = Math.round(edge.length() / CLIFF_STEP)
    const normal = new THREE.Vector2(edge.y, -edge.x).normalize()
    for (let step = 0; step < steps; step++) {
      points.push({ position: corner.clone().lerp(next, step / steps), normal: normal.clone(), along })
      along += edge.length() / steps
    }
  })
  const reach = Math.round(SMOOTHING / CLIFF_STEP)
  const smoothed = points.map((_, i) => {
    const sum = new THREE.Vector2()
    for (let offset = -reach; offset <= reach; offset++) {
      sum.add(points[(i + offset + points.length) % points.length].normal)
    }
    return sum.normalize()
  })
  return points.map((point, i) => ({ ...point, normal: smoothed[i] }))
}

const rockColor = (depth: number, along: number) => {
  if (depth < SOIL) {
    return SOIL_COLOR
  }
  const strata = THREE.MathUtils.smoothstep(Math.sin(depth * 0.9 + noise(along * 0.02, depth * 0.1) * 2), 0.2, 0.9)
  const color = ROCK_COLOR.clone().lerp(STRATA_COLOR, strata * 0.7)
  return color.lerp(WET_COLOR, THREE.MathUtils.smoothstep(depth, -SEA_LEVEL - 4, -SEA_LEVEL + 1))
}

const cliffGeometry = () => {
  const coast = coastline()
  const positions: number[] = []
  const colors: number[] = []
  const indices: number[] = []
  coast.forEach(({ position, normal, along }) => {
    for (let row = 0; row <= CLIFF_ROWS; row++) {
      const t = row / CLIFF_ROWS
      const edge = row === 0
      const jitter = edge ? 0 : noise(along * 0.13, row * 1.7) * 1.1
      const depth = t * CLIFF_DEPTH + jitter
      const ledge = THREE.MathUtils.smoothstep(THREE.MathUtils.euclideanModulo(depth / LEDGE_HEIGHT + noise(along * 0.03, 3) * 0.4, 1), 0.55, 0.8)
      const crack = noise(along * 0.09, depth * 0.25) + 0.5 * noise(along * 0.23, depth * 0.6)
      const bulge = edge ? 0 : FLARE * t ** 1.3 + Math.min(t * 4, 1) * (ROUGH * crack + LEDGE * (ledge + Math.floor(depth / LEDGE_HEIGHT)) * 0.5)
      const shift = edge ? 0 : SHIFT * noise(along * 0.2, depth * 0.3)
      positions.push(
        position.x + normal.x * bulge - normal.y * shift,
        -depth,
        position.y + normal.y * bulge + normal.x * shift
      )
      colors.push(...rockColor(depth, along).toArray())
    }
  })
  const columns = CLIFF_ROWS + 1
  coast.forEach((_, i) => {
    const next = (i + 1) % coast.length
    for (let row = 0; row < CLIFF_ROWS; row++) {
      const [a, b] = [i * columns + row, next * columns + row]
      indices.push(a, b, a + 1, b, b + 1, a + 1)
    }
  })
  const geometry = new THREE.BufferGeometry()
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3))
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3))
  geometry.setIndex(indices)
  const faceted = geometry.toNonIndexed()
  faceted.computeVertexNormals()
  return faceted
}

const boulderGeometry = (seed: number) => {
  const geometry = new THREE.IcosahedronGeometry(1, 0)
  const position = geometry.getAttribute('position')
  for (let i = 0; i < position.count; i++) {
    const scale = 0.75 + 0.5 * hash(seed, i)
    position.setXYZ(i, position.getX(i) * scale, position.getY(i) * scale * 0.7, position.getZ(i) * scale)
  }
  geometry.computeVertexNormals()
  return geometry
}

const Boulders = (material: THREE.Material) => {
  const coast = coastline()
  const shapes = [0, 1, 2].map(boulderGeometry)
  const boulders = new THREE.Group()
  for (let i = 0; i < BOULDERS; i++) {
    const { position, normal } = coast[Math.floor(hash(i, 7) * coast.length)]
    const size = 2.5 + hash(i, 3) * 5
    const boulder = new THREE.Mesh(shapes[i % shapes.length], material)
    const reach = FLARE + LEDGE * 2 + hash(i, 5) * 10
    boulder.position.set(position.x + normal.x * reach, SEA_LEVEL + size * 0.15, position.y + normal.y * reach)
    boulder.scale.setScalar(size)
    boulder.rotation.set(hash(i, 1) * 3, hash(i, 2) * 6, hash(i, 4) * 3)
    boulders.add(boulder)
  }
  return boulders
}

const Sea = () => {
  const center = PLATE.min.clone().add(PLATE.max).multiplyScalar(0.5)
  const half = PLATE.max.clone().sub(PLATE.min).multiplyScalar(0.5)
  const material = new THREE.ShaderMaterial({
    uniforms: THREE.UniformsUtils.merge([
      THREE.UniformsLib.fog,
      {
        deepColor: { value: new THREE.Color(DEEP_COLOR) },
        horizonColor: { value: new THREE.Color(HORIZON_COLOR) },
        zenithColor: { value: new THREE.Color(ZENITH_COLOR) },
        moonColor: { value: new THREE.Color(MOON_GLINT) },
        moonDirection: { value: MOON_DIRECTION },
        cityColor: { value: CITY_GLOW },
        foamColor: { value: FOAM_COLOR },
        islandCenter: { value: center },
        islandHalf: { value: half },
        shore: { value: FLARE },
        scale: { value: 1 },
        time: { value: 0 },
        opacity: { value: 0 }
      }
    ]),
    vertexShader: seaVertex,
    fragmentShader: seaFragment,
    transparent: true,
    fog: true
  })
  const sea = new THREE.Mesh(new THREE.CircleGeometry(SEA_RADIUS, 96).rotateX(-Math.PI / 2), material)
  sea.position.set(center.x, SEA_LEVEL, center.y)
  sea.renderOrder = -1
  return sea
}

export const initializeIsland = (world: THREE.Object3D): Island => {
  const rock = new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 0.95 })
  const boulder = new THREE.MeshStandardMaterial({ color: WET_COLOR, flatShading: true, roughness: 0.8 })
  const cliffs = new THREE.Mesh(cliffGeometry(), rock)
  cliffs.castShadow = true
  cliffs.receiveShadow = true
  const sea = Sea()
  world.add(cliffs, Boulders(boulder), sea)
  return { sea, world }
}

export const animateIsland = ({ sea, world }: Island, time: number) => {
  const { uniforms } = sea.material
  uniforms.time.value = time / 1000
  uniforms.scale.value = world.scale.x
  uniforms.opacity.value = THREE.MathUtils.smoothstep(descent.value, SEA_FROM, SEA_TO)
  sea.visible = uniforms.opacity.value > 0
}
