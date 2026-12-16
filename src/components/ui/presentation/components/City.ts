import * as THREE from 'three'
import { loadModel, type SceneModel } from '../Loader'
import { lightUpCity, animateCityLights } from './CityLights'
import { initializeTraffic, animateTraffic } from './Traffic'
import { bakeCityShade, paintCityLight } from './Lightmap'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'

const SCHOOL_TURN = -0.5
const SCHOOL_SHIFT = 9

const isVehicle = (mesh: THREE.Object3D) => /WHEEL|^BODY|^Body/.test(mesh.name)

const castShadows = (city: THREE.Object3D) => {
  city.traverse(child => {
    if (child instanceof THREE.Mesh && child.material instanceof THREE.MeshStandardMaterial) {
      child.castShadow = !isVehicle(child)
      child.receiveShadow = true
    }
  })
}

const flipWinding = (geometry: THREE.BufferGeometry) => {
  const index = geometry.index ? Array.from(geometry.index.array) : Array.from({ length: geometry.getAttribute('position').count }, (_, i) => i)
  for (let i = 0; i < index.length; i += 3) {
    [index[i + 1], index[i + 2]] = [index[i + 2], index[i + 1]]
  }
  return geometry.setIndex(index)
}

const inCitySpace = (mesh: THREE.Mesh, fromCity: THREE.Matrix4) => {
  const matrix = fromCity.clone().multiply(mesh.matrixWorld)
  const geometry = mesh.geometry.clone().applyMatrix4(matrix)
  return matrix.determinant() < 0 ? flipWinding(geometry) : geometry
}

const isStill = (mesh: THREE.Object3D, studio: Set<THREE.Object3D>) =>
  mesh instanceof THREE.Mesh &&
  mesh.material instanceof THREE.MeshStandardMaterial &&
  !mesh.children.length &&
  !isVehicle(mesh) &&
  !mesh.name.startsWith('SIGN_') &&
  !studio.has(mesh)

const mergeCity = (city: THREE.Object3D) => {
  city.updateMatrixWorld(true)
  const fromCity = city.matrixWorld.clone().invert()
  const studio = new Set<THREE.Object3D>()
  city.getObjectByName('STUDIO')?.traverse(child => studio.add(child))

  const still: THREE.Mesh[] = []
  city.traverse(child => {
    if (isStill(child, studio)) {
      still.push(child as THREE.Mesh)
    }
  })

  const groups = new Map<string, { mesh: THREE.Mesh, geometries: THREE.BufferGeometry[] }>()
  still.forEach(mesh => {
    const geometry = inCitySpace(mesh, fromCity)
    const key = [(mesh.material as THREE.Material).uuid, Object.keys(geometry.attributes).sort().join(), !!geometry.index].join('|')
    const group = groups.get(key) ?? { mesh, geometries: [] }
    group.geometries.push(geometry)
    groups.set(key, group)
  })

  groups.forEach(({ mesh, geometries }) => {
    const merged = new THREE.Mesh(mergeGeometries(geometries), mesh.material)
    merged.castShadow = true
    merged.receiveShadow = true
    merged.onBeforeRender = mesh.onBeforeRender
    city.add(merged)
  })
  still.forEach(mesh => mesh.removeFromParent())
}

const bakeCity = (city: THREE.Object3D, renderer: THREE.WebGLRenderer) => {
  bakeCityShade(renderer, city)
  paintCityLight(renderer)
  mergeCity(city)
  renderer.shadowMap.needsUpdate = true
}

const turnSchool = (city: THREE.Object3D) => {
  const school = city.getObjectByName('SCHOOL')
  if (school) {
    school.rotation.y = SCHOOL_TURN
    school.position.x += SCHOOL_SHIFT
  }
}

const initializeCity = (world: THREE.Object3D, onProgress?: (loaded: number) => void) =>
  loadModel('/assets/gltf/city.glb', onProgress)
    .then(model => {
      const { scene: city } = model as SceneModel
      world.add(city)
      turnSchool(city)
      lightUpCity(city)
      initializeTraffic(city)
      castShadows(city)
      return city
    })

const animateCity = (time: number) => {
  animateTraffic(time)
  animateCityLights(time)
}

export { initializeCity, animateCity, bakeCity }
