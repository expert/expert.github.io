import * as THREE from 'three'
import skyVertex from '../shaders/sky.vertex.glsl'
import skyFragment from '../shaders/sky.fragment.glsl'

const MOON_DIRECTION = new THREE.Vector3(-0.92, 0.32, -0.36).normalize()
const HORIZON_COLOR = 0x16244a
const ZENITH_COLOR = 0x02040d

const CITY_CENTER = new THREE.Vector3(-45, 0, 54)
const MOON_DISTANCE = 600
const MOON_LIGHT = 2
const SKY_LIGHT = 1.7
const SHADOW_SIZE = 4096
const SHADOW_REACH = 360
const SHADOW_EVERY = 1000
const ENVIRONMENT = 1.4

type Night = {
  sky: THREE.Mesh<THREE.SphereGeometry, THREE.ShaderMaterial>
  renderer: THREE.WebGLRenderer
  world: THREE.Object3D
  shadows: { scale: number, time: number }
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

const MoonLight = () => {
  const light = new THREE.DirectionalLight(0xaebfff, MOON_LIGHT)
  light.position.copy(MOON_DIRECTION).multiplyScalar(MOON_DISTANCE).add(CITY_CENTER)
  light.target.position.copy(CITY_CENTER)
  light.castShadow = true
  light.shadow.mapSize.setScalar(SHADOW_SIZE)
  light.shadow.bias = -0.0004
  light.shadow.normalBias = 0.4
  light.shadow.radius = 3
  Object.assign(light.shadow.camera, {
    left: -SHADOW_REACH,
    right: SHADOW_REACH,
    top: SHADOW_REACH,
    bottom: -SHADOW_REACH,
    near: 1,
    far: MOON_DISTANCE * 2
  })
  light.shadow.camera.updateProjectionMatrix()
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
  renderer.shadowMap.type = THREE.PCFSoftShadowMap
  renderer.shadowMap.autoUpdate = false
  return { sky, renderer, world, shadows: { scale: 0, time: 0 } }
}

const animateNight = ({ sky, renderer, world, shadows }: Night, time: number): void => {
  sky.material.uniforms.time.value = time / 1000
  if (world.scale.x !== shadows.scale || time - shadows.time > SHADOW_EVERY) {
    renderer.shadowMap.needsUpdate = true
    shadows.scale = world.scale.x
    shadows.time = time
  }
}

export { initializeNight, animateNight, HORIZON_COLOR, ZENITH_COLOR, MOON_DIRECTION }
