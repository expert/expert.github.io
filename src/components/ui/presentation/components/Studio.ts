import * as THREE from 'three'
import { loadModel, type SceneModel } from '../Loader'

type Piece = {
  model: string
  at: [number, number]
  turn: number
  lift?: number
  scale?: number
}

const ROOM = {
  back: 22.3,
  front: 34.86,
  left: -140.75,
  right: -152.95,
  floor: 37.62,
  ceiling: 46.3
}

const FACADE = {
  from: 37.6,
  to: 46.4,
  depth: 0.3,
  left: -140.67,
  right: -153.35,
  uv: new THREE.Vector2(0.3527, 0.2158)
}

const CUT = 0.05
const INSIDE = new THREE.Box3(new THREE.Vector3(22, 0, -153.3), new THREE.Vector3(Infinity, 0, -140.4))
const WINDOWS = [-151.65, -146.97, -142.08]
const WINDOW_WIDTH = 2.4
const WINDOW_SILL = 0.9
const WINDOW_TOP = 7.9
const TRANSOM = 3
const BAR = 0.12

const SCALE = 2
const DESK = new THREE.Vector3(23.22, ROOM.floor + 0.915 * SCALE, -146.97)
const POSTER_WIDTH = 2
const POSTER_FRAME = 0.08
const POSTERS = ['game-safari', 'game-final-space', 'game-zoo']
const POSTER_GAP = 0.35
const POSTER_HEIGHT = 3.9

const WALL = 0xd8d2c8
const ACCENT = 0x1e2a4a
const CEILING = 0xe9e5de
const FRAME = 0x14161f
const FLOOR_TILE = 8
const LIGHT = 0xffc98a

const PIECES: Piece[] = [
  { model: 'work_table_014', at: [DESK.x, DESK.z], turn: Math.PI / 2 },
  { model: 'chair_033', at: [25.9, -145.6], turn: -Math.PI / 2 + 0.55 },
  { model: 'electronics_026', at: [22.8, -145.35], turn: Math.PI / 2, lift: DESK.y - ROOM.floor, scale: 0.8 },
  { model: 'flower_016', at: [22.8, -148.3], turn: 0.8, lift: DESK.y - ROOM.floor, scale: 0.8 },
  { model: 'shelf_007', at: [22.85, -151.3], turn: Math.PI / 2 },
  { model: 'flower_002', at: [22.85, -151.8], turn: 0.4, lift: 0.96 * SCALE },
  { model: 'sofa_019', at: [28.6, -142.35], turn: Math.PI },
  { model: 'coffee_table_005', at: [28.6, -145.4], turn: Math.PI / 2 },
  { model: 'carpet_008', at: [28.6, -145.4], turn: 0 },
  { model: 'flower_016', at: [28.4, -145.6], turn: 0, lift: 0.68 * SCALE },
  { model: 'lamp_008', at: [32.4, -141.6], turn: -Math.PI / 2 },
  { model: 'flower_019', at: [33.6, -152.1], turn: -0.6 }
]

const cutFacade = (city: THREE.Object3D) => {
  const building = city.getObjectByName('CENTER_BUILDING_Material022_0') as THREE.Mesh | undefined
  if (!building?.geometry.index) {
    return undefined
  }
  city.updateMatrixWorld(true)
  const toCity = city.matrixWorld.clone().invert().multiply(building.matrixWorld)
  const { geometry } = building
  const position = geometry.getAttribute('position')
  const index = geometry.index!
  const triangle = new THREE.Triangle()
  const center = new THREE.Vector3()
  const kept: number[] = []
  for (let i = 0; i < index.count; i += 3) {
    const [a, b, c] = [index.getX(i), index.getX(i + 1), index.getX(i + 2)]
    triangle.setFromAttributeAndIndices(position, a, b, c)
    triangle.getMidpoint(center).applyMatrix4(toCity)
    const isInside = center.x > INSIDE.min.x && center.y > FACADE.from + CUT && center.y < FACADE.to - CUT &&
      center.z > INSIDE.min.z && center.z < INSIDE.max.z
    if (!isInside) {
      kept.push(a, b, c)
    }
  }
  geometry.setIndex(kept)
  return building.material as THREE.Material
}

const windowWall = (material: THREE.Material) => {
  const width = FACADE.left - FACADE.right
  const height = FACADE.to - FACADE.from
  const shape = new THREE.Shape()
    .moveTo(0, 0)
    .lineTo(width, 0)
    .lineTo(width, height)
    .lineTo(0, height)
    .lineTo(0, 0)
  WINDOWS.forEach(z => {
    const left = FACADE.left - z - WINDOW_WIDTH / 2
    const opening = new THREE.Path()
      .moveTo(left, WINDOW_SILL)
      .lineTo(left, WINDOW_TOP)
      .lineTo(left + WINDOW_WIDTH, WINDOW_TOP)
      .lineTo(left + WINDOW_WIDTH, WINDOW_SILL)
      .lineTo(left, WINDOW_SILL)
    shape.holes.push(opening)
  })

  const geometry = new THREE.ExtrudeGeometry(shape, { depth: FACADE.depth, bevelEnabled: false })
  const uv = geometry.getAttribute('uv')
  for (let i = 0; i < uv.count; i++) {
    uv.setXY(i, FACADE.uv.x, FACADE.uv.y)
  }
  geometry.setAttribute('glowSeed', new THREE.Float32BufferAttribute(new Float32Array(uv.count), 1))

  const wall = new THREE.Mesh(geometry, material)
  wall.rotation.y = Math.PI / 2
  wall.position.set(ROOM.front - FACADE.depth, FACADE.from, FACADE.left)
  return wall
}

const windowBars = () => {
  const material = new THREE.MeshStandardMaterial({ color: FRAME, roughness: 0.5, metalness: 0.6 })
  const bars = new THREE.Group()
  WINDOWS.forEach(z => {
    const transom = new THREE.Mesh(new THREE.BoxGeometry(BAR, BAR, WINDOW_WIDTH), material)
    transom.position.set(ROOM.front - FACADE.depth / 2, FACADE.from + TRANSOM, z)
    bars.add(transom)
  })
  return bars
}

const plane = (width: number, height: number, material: THREE.Material) =>
  new THREE.Mesh(new THREE.PlaneGeometry(width, height), material)

const shell = (floor: THREE.Material) => {
  const width = ROOM.left - ROOM.right
  const depth = ROOM.front - ROOM.back
  const height = ROOM.ceiling - ROOM.floor
  const middle = new THREE.Vector3((ROOM.back + ROOM.front) / 2, (ROOM.floor + ROOM.ceiling) / 2, (ROOM.left + ROOM.right) / 2)
  const wall = new THREE.MeshStandardMaterial({ color: WALL, roughness: 0.92 })
  const accent = new THREE.MeshStandardMaterial({ color: ACCENT, roughness: 0.85 })
  const ceiling = new THREE.MeshStandardMaterial({ color: CEILING, roughness: 0.95 })
  const room = new THREE.Group()

  const ground = plane(depth, width, floor)
  ground.rotation.x = -Math.PI / 2
  ground.position.set(middle.x, ROOM.floor, middle.z)

  const top = plane(depth, width, ceiling)
  top.rotation.x = Math.PI / 2
  top.position.set(middle.x, ROOM.ceiling, middle.z)

  const back = plane(width, height, accent)
  back.rotation.y = Math.PI / 2
  back.position.set(ROOM.back, middle.y, middle.z)

  const left = plane(depth, height, wall)
  left.rotation.y = Math.PI
  left.position.set(middle.x, middle.y, ROOM.left)

  const right = plane(depth, height, wall)
  right.position.set(middle.x, middle.y, ROOM.right)

  room.add(ground, top, back, left, right)
  return room
}

const floorMaterial = async () => {
  const { scene } = await loadModel('/assets/studio/floor_029.glb') as SceneModel
  let source: THREE.MeshStandardMaterial | undefined
  scene.traverse(child => {
    if (child instanceof THREE.Mesh) {
      source = child.material as THREE.MeshStandardMaterial
    }
  })
  const material = source!.clone()
  const map = material.map!.clone()
  map.wrapS = THREE.RepeatWrapping
  map.wrapT = THREE.RepeatWrapping
  map.repeat.set((ROOM.front - ROOM.back) / FLOOR_TILE, (ROOM.left - ROOM.right) / FLOOR_TILE)
  material.map = map
  return material
}

const placePiece = async (piece: Piece) => {
  const { scene: model } = await loadModel(`/assets/studio/${piece.model}.glb`) as SceneModel
  model.scale.setScalar((piece.scale ?? 1) * SCALE)
  model.rotation.y = piece.turn
  model.position.set(piece.at[0], ROOM.floor + (piece.lift ?? 0), piece.at[1])
  return model
}

const poster = (texture: THREE.Texture, frame: THREE.Material) => {
  const image = texture.image as HTMLImageElement
  const height = POSTER_WIDTH * image.height / image.width
  const group = new THREE.Group()
  const border = new THREE.Mesh(
    new THREE.BoxGeometry(0.06, height + POSTER_FRAME * 2, POSTER_WIDTH + POSTER_FRAME * 2),
    frame
  )
  const art = plane(POSTER_WIDTH, height, new THREE.MeshStandardMaterial({ map: texture, roughness: 0.6 }))
  art.rotation.y = Math.PI / 2
  art.position.x = 0.031
  group.add(border, art)
  return group
}

const hangPosters = async () => {
  const loader = new THREE.TextureLoader()
  const frame = new THREE.MeshStandardMaterial({ color: FRAME, roughness: 0.4 })
  const textures = await Promise.all(POSTERS.map(name => loader.loadAsync(`/assets/studio/${name}.webp`)))
  const span = POSTER_WIDTH + POSTER_FRAME * 2 + POSTER_GAP
  return textures.map((texture, i) => {
    texture.colorSpace = THREE.SRGBColorSpace
    texture.anisotropy = 8
    const art = poster(texture, frame)
    art.position.set(ROOM.back + 0.03, ROOM.floor + POSTER_HEIGHT, DESK.z + (i - (POSTERS.length - 1) / 2) * span)
    return art
  })
}

const lights = () => {
  const ceiling = new THREE.PointLight(LIGHT, 160, 22)
  ceiling.position.set(28.5, ROOM.ceiling - 1, -146.9)
  const desk = new THREE.PointLight(LIGHT, 6, 5)
  desk.position.set(23.9, DESK.y + 1.1, -145.4)
  return [ceiling, desk]
}

const initializeStudio = async (city: THREE.Object3D) => {
  const facade = cutFacade(city)
  if (!facade) {
    return
  }
  const studio = new THREE.Group()
  studio.name = 'STUDIO'
  studio.add(windowWall(facade), windowBars(), ...lights())
  city.add(studio)

  const [floor, posters, pieces] = await Promise.all([
    floorMaterial(),
    hangPosters(),
    Promise.all(PIECES.map(placePiece))
  ])
  studio.add(shell(floor), ...posters, ...pieces)
  studio.traverse(child => {
    if (child instanceof THREE.Mesh) {
      child.castShadow = true
      child.receiveShadow = true
    }
  })
}

export { initializeStudio, DESK }
