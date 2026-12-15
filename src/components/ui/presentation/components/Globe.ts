import * as THREE from 'three'
import land from '../data/land.json'

export const GLOBE_CENTER = new THREE.Vector3(0, 700, 0)

const RADIUS = 70
const CHISINAU = { lat: 47.01, lon: 28.86 }
const SWAY = 0.35
const TILT = 0.7

const toSurface = (lat: number, lon: number, radius = RADIUS) => {
  const phi = THREE.MathUtils.degToRad(90 - lat)
  const theta = THREE.MathUtils.degToRad(lon + 180)
  return new THREE.Vector3(
    -radius * Math.sin(phi) * Math.cos(theta),
    radius * Math.cos(phi),
    radius * Math.sin(phi) * Math.sin(theta)
  )
}

type Rim = {
  color: number
  base?: number
  power: number
  side: THREE.Side
  additive: boolean
  inner?: boolean
}

const rimMaterial = ({ color, base = 0x000000, power, side, additive, inner = false }: Rim) => new THREE.ShaderMaterial({
  uniforms: {
    color: { value: new THREE.Color(color) },
    base: { value: new THREE.Color(base) },
    power: { value: power }
  },
  vertexShader: `
    varying vec3 vNormal;
    varying vec3 vView;
    void main() {
      vec4 world = modelMatrix * vec4(position, 1.0);
      vNormal = normalize(mat3(modelMatrix) * normal);
      vView = normalize(cameraPosition - world.xyz);
      gl_Position = projectionMatrix * viewMatrix * world;
    }
  `,
  fragmentShader: `
    uniform vec3 color;
    uniform vec3 base;
    uniform float power;
    varying vec3 vNormal;
    varying vec3 vView;
    void main() {
      float facing = abs(dot(normalize(vNormal), normalize(vView)));
      float rim = ${inner ? 'pow(clamp(facing * 2.2, 0.0, 1.0), power) * 0.9' : 'pow(1.0 - facing, power)'};
      gl_FragColor = vec4(mix(base, color, rim), ${additive ? 'rim' : '1.0'});
      #include <colorspace_fragment>
    }
  `,
  side,
  transparent: additive,
  blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending,
  depthWrite: !additive
})

const Ocean = () => new THREE.Mesh(
  new THREE.SphereGeometry(RADIUS, 96, 64),
  rimMaterial({ color: 0x3b4fd6, base: 0x03050f, power: 2.6, side: THREE.FrontSide, additive: false })
)

const Atmosphere = () => new THREE.Mesh(
  new THREE.SphereGeometry(RADIUS * 1.12, 96, 64),
  rimMaterial({ color: 0x4cc9f0, power: 2.5, side: THREE.BackSide, additive: true, inner: true })
)

const dotTexture = () => {
  const size = 64
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = size
  const context = canvas.getContext('2d')!
  context.fillStyle = '#fff'
  context.beginPath()
  context.arc(size / 2, size / 2, size / 2 - 2, 0, Math.PI * 2)
  context.fill()
  return new THREE.CanvasTexture(canvas)
}

const Land = () => {
  const positions: number[] = []
  for (let i = 0; i < land.length; i += 2) {
    positions.push(...toSurface(land[i] / 10, land[i + 1] / 10, RADIUS * 1.003).toArray())
  }
  const geometry = new THREE.BufferGeometry()
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3))
  return new THREE.Points(geometry, new THREE.PointsMaterial({
    color: 0x9fb0ff,
    size: 1.25,
    map: dotTexture(),
    alphaTest: 0.5,
    fog: false
  }))
}

const Pin = () => {
  const pin = new THREE.Group()
  const surface = toSurface(CHISINAU.lat, CHISINAU.lon)
  const normal = surface.clone().normalize()
  const glow = new THREE.Color(0x67e8f9).multiplyScalar(4)

  const head = new THREE.Mesh(
    new THREE.SphereGeometry(1.6, 16, 12),
    new THREE.MeshBasicMaterial({ color: glow, fog: false })
  )
  head.position.copy(surface).addScaledVector(normal, 9)

  const beam = new THREE.Mesh(
    new THREE.CylinderGeometry(0.25, 0.25, 9, 8),
    new THREE.MeshBasicMaterial({ color: glow, fog: false })
  )
  beam.position.copy(surface).addScaledVector(normal, 4.5)
  beam.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), normal)

  const ring = new THREE.Mesh(
    new THREE.RingGeometry(2.2, 2.8, 48),
    new THREE.MeshBasicMaterial({ color: glow, transparent: true, side: THREE.DoubleSide, fog: false })
  )
  ring.position.copy(surface).addScaledVector(normal, 0.3)
  ring.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), normal)

  pin.add(head, beam, ring)
  return { pin, ring }
}

const facingYaw = () => {
  const { x, z } = toSurface(CHISINAU.lat, CHISINAU.lon)
  return -Math.atan2(x, z)
}

export const initializeGlobe = (scene: THREE.Scene) => {
  const globe = new THREE.Group()
  const { pin, ring } = Pin()
  globe.add(Ocean(), Land(), pin)
  globe.position.copy(GLOBE_CENTER)
  globe.rotation.set(TILT, facingYaw(), 0)

  const atmosphere = Atmosphere()
  atmosphere.position.copy(GLOBE_CENTER)

  scene.add(globe, atmosphere)
  return { globe, ring, yaw: globe.rotation.y }
}

export const animateGlobe = (
  { globe, ring, yaw }: ReturnType<typeof initializeGlobe>,
  time: number
) => {
  const seconds = time / 1000
  globe.rotation.y = yaw + Math.sin(seconds * 0.15) * SWAY
  const pulse = (seconds * 0.6) % 1
  ring.scale.setScalar(1 + pulse * 3)
  const material = ring.material as THREE.MeshBasicMaterial
  material.opacity = 1 - pulse
}
