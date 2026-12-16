import * as THREE from 'three'
import skyVertex from '../shaders/sky.vertex.glsl'
import skyFragment from '../shaders/sky.fragment.glsl'
import { inWorld } from './Globe'

const MOON_DIRECTION = new THREE.Vector3(-0.92, 0.32, -0.36).normalize()
const HORIZON_COLOR = 0x16244a
const ZENITH_COLOR = 0x02040d

const CITY_CENTER = new THREE.Vector3(-45, 0, 54)
const MOON_DISTANCE = 600
const MOON_LIGHT = 2
const SKY_LIGHT = 1.7
const SHADOW_SIZE = 4096
const SHADOW_BOX = new THREE.Box3(new THREE.Vector3(-285, -2, -213), new THREE.Vector3(195, 70, 321))
const SHADOW_BLUR = 3
const ENVIRONMENT = 1.4

type Night = {
  sky: THREE.Mesh<THREE.SphereGeometry, THREE.ShaderMaterial>
  moon: THREE.DirectionalLight
  world: THREE.Object3D
  shadows: Shadows
}

type Shadows = {
  scale: number
  position: THREE.Vector3
  target: THREE.Vector3
  bounds: Pick<THREE.OrthographicCamera, 'left' | 'right' | 'top' | 'bottom' | 'near' | 'far'>
  normalBias: number
}

const Sky = () => {
  const material = new THREE.ShaderMaterial({
    uniforms: {
      zenithColor: { value: new THREE.Color(ZENITH_COLOR) },
      horizonColor: { value: new THREE.Color(HORIZON_COLOR) },
      moonColor: { value: new THREE.Color(0xfff1d6) },
      moonDirection: { value: MOON_DIRECTION },
      time: { value: 0 }
    },
    vertexShader: skyVertex,
    fragmentShader: skyFragment,
    side: THREE.BackSide,
    depthWrite: false
  })
  const sky = new THREE.Mesh(new THREE.SphereGeometry(1, 48, 24), material)
  sky.frustumCulled = false
  sky.renderOrder = -1
  return sky
}

const fitShadow = (light: THREE.DirectionalLight) => {
  const camera = light.shadow.camera
  camera.position.copy(light.position)
  camera.lookAt(light.target.position)
  camera.updateMatrixWorld()
  const { min, max } = SHADOW_BOX
  const view = new THREE.Box3()
  for (const x of [min.x, max.x]) {
    for (const y of [min.y, max.y]) {
      for (const z of [min.z, max.z]) {
        view.expandByPoint(new THREE.Vector3(x, y, z).applyMatrix4(camera.matrixWorldInverse))
      }
    }
  }
  Object.assign(camera, {
    left: view.min.x,
    right: view.max.x,
    bottom: view.min.y,
    top: view.max.y,
    near: -view.max.z - 1,
    far: -view.min.z + 1
  })
  camera.updateProjectionMatrix()
}

const MoonLight = () => {
  const light = new THREE.DirectionalLight(0xaebfff, MOON_LIGHT)
  light.position.copy(MOON_DIRECTION).multiplyScalar(MOON_DISTANCE).add(CITY_CENTER)
  light.target.position.copy(CITY_CENTER)
  light.castShadow = true
  light.shadow.mapSize.setScalar(SHADOW_SIZE)
  light.shadow.bias = -0.0005
  light.shadow.normalBias = 0.3
  light.shadow.radius = SHADOW_BLUR
  light.shadow.blurSamples = 12
  fitShadow(light)
  return light
}

const skyEnvironment = (renderer: THREE.WebGLRenderer, sky: THREE.Mesh) => {
  const scene = new THREE.Scene()
  const reflection = sky.clone()
  reflection.scale.setScalar(50)
  scene.add(reflection)
  const generator = new THREE.PMREMGenerator(renderer)
  const { texture } = generator.fromScene(scene, 0, 0.1, 100)
  generator.dispose()
  return texture
}

const initializeNight = (scene: THREE.Scene, renderer: THREE.WebGLRenderer, world: THREE.Object3D): Night => {
  const sky = Sky()
  const moon = MoonLight()
  scene.add(sky, moon, moon.target)
  scene.add(new THREE.HemisphereLight(0x5b6fa6, 0x1a1c2e, SKY_LIGHT))
  scene.fog = new THREE.FogExp2(HORIZON_COLOR, 0.0016)
  scene.environment = skyEnvironment(renderer, sky)
  scene.environmentIntensity = ENVIRONMENT
  renderer.shadowMap.enabled = true
  renderer.shadowMap.type = THREE.VSMShadowMap
  renderer.shadowMap.autoUpdate = false
  return { sky, moon, world, shadows: shadowsOf(moon) }
}

const shadowsOf = (moon: THREE.DirectionalLight): Shadows => {
  const { left, right, top, bottom, near, far } = moon.shadow.camera
  return {
    scale: 1,
    position: moon.position.clone(),
    target: moon.target.position.clone(),
    bounds: { left, right, top, bottom, near, far },
    normalBias: moon.shadow.normalBias
  }
}

const scaleShadows = (moon: THREE.DirectionalLight, shadows: Shadows, scale: number) => {
  moon.position.copy(inWorld(shadows.position, scale))
  moon.target.position.copy(inWorld(shadows.target, scale))
  const camera = moon.shadow.camera
  for (const [side, value] of Object.entries(shadows.bounds)) {
    camera[side as keyof Shadows['bounds']] = value * scale
  }
  camera.updateProjectionMatrix()
  moon.updateMatrixWorld()
  moon.target.updateMatrixWorld()
  moon.shadow.updateMatrices(moon)
  moon.shadow.normalBias = shadows.normalBias * scale
  shadows.scale = scale
}

const animateNight = ({ sky, moon, world, shadows }: Night, time: number): void => {
  sky.material.uniforms.time.value = time / 1000
  if (world.scale.x !== shadows.scale) {
    scaleShadows(moon, shadows, world.scale.x)
  }
}

export { initializeNight, animateNight, HORIZON_COLOR, ZENITH_COLOR, MOON_DIRECTION }
