import * as THREE from 'three'
import skyVertex from '../shaders/sky.vertex.glsl'
import skyFragment from '../shaders/sky.fragment.glsl'

const MOON_DIRECTION = new THREE.Vector3(-0.92, 0.075, -0.36).normalize()
const HORIZON_COLOR = 0x16244a
const ZENITH_COLOR = 0x02040d

type Night = {
  sky: THREE.Mesh<THREE.SphereGeometry, THREE.ShaderMaterial>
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
  const light = new THREE.DirectionalLight(0xaebfff, 1.4)
  light.position.copy(MOON_DIRECTION).multiplyScalar(500)
  return light
}

const initializeNight = (scene: THREE.Scene): Night => {
  const sky = Sky()
  scene.add(sky)
  scene.add(MoonLight())
  scene.add(new THREE.HemisphereLight(0x5b6fa6, 0x1a1c2e, 2.4))
  scene.fog = new THREE.FogExp2(HORIZON_COLOR, 0.0016)
  return { sky }
}

const animateNight = ({ sky }: Night, time: number): void => {
  sky.material.uniforms.time.value = time / 1000
}

export { initializeNight, animateNight, HORIZON_COLOR, ZENITH_COLOR, MOON_DIRECTION }
