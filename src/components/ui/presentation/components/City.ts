import * as THREE from 'three'
import { loadModel, type SceneModel } from '../Loader'
import { lightUpCity } from './CityLights'
const City = function() {
  console.log('Should start the city')
}

const initializeCity = (scene: THREE.Object3D) => {
  const city = City()

  const cityModel = loadModel('/assets/gltf/city.glb').then(model => {

    const { scene: city } = model as SceneModel
    scene.add(city)
    lightUpCity(city, scene)
    console.log(model)
  })
  .catch(error => console.error(error))
  return city
} 

const animateCity = (time: number): void => {
} 

export { initializeCity, animateCity }
