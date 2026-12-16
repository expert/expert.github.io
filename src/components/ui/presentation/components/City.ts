import * as THREE from 'three'
import { loadModel, type SceneModel } from '../Loader'
import { lightUpCity } from './CityLights'
import { initializeTraffic, animateTraffic } from './Traffic'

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

const turnSchool = (city: THREE.Object3D) => {
  const school = city.getObjectByName('SCHOOL')
  if (school) {
    school.rotation.y = SCHOOL_TURN
    school.position.x += SCHOOL_SHIFT
  }
}

const initializeCity = (world: THREE.Object3D) =>
  loadModel('/assets/gltf/city.glb')
    .then(model => {
      const { scene: city } = model as SceneModel
      world.add(city)
      turnSchool(city)
      lightUpCity(city, world)
      initializeTraffic(city)
      castShadows(city)
      return city
    })

const animateCity = (time: number) => {
  animateTraffic(time)
}

export { initializeCity, animateCity }
