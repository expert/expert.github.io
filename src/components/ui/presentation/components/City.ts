import * as THREE from 'three'
import { loadModel, type SceneModel } from '../Loader'
import { lightUpCity } from './CityLights'
import { initializeTraffic, animateTraffic } from './Traffic'

const SCHOOL_TURN = -0.5
const SCHOOL_SHIFT = 9

const turnSchool = (city: THREE.Object3D) => {
  const school = city.getObjectByName('SCHOOL')
  if (school) {
    school.rotation.y = SCHOOL_TURN
    school.position.x += SCHOOL_SHIFT
  }
}

const initializeCity = (world: THREE.Object3D) => {
  loadModel('/assets/gltf/city.glb')
    .then(model => {
      const { scene: city } = model as SceneModel
      world.add(city)
      turnSchool(city)
      lightUpCity(city, world)
      initializeTraffic(city)
    })
    .catch(error => console.error(error))
}

const animateCity = (time: number) => {
  animateTraffic(time)
}

export { initializeCity, animateCity }
