import * as THREE from 'three'
import { loadModel, type SceneModel } from '../Loader'
import { lightUpCity } from './CityLights'
import { initializeTraffic, animateTraffic } from './Traffic'

const initializeCity = (world: THREE.Object3D) => {
  loadModel('/assets/gltf/city.glb')
    .then(model => {
      const { scene: city } = model as SceneModel
      world.add(city)
      lightUpCity(city, world)
      initializeTraffic(city)
    })
    .catch(error => console.error(error))
}

const animateCity = (time: number) => {
  animateTraffic(time)
}

export { initializeCity, animateCity }
