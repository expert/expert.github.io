import * as THREE from 'three'
import land from '../data/land.json'

export const descent = { value: 0 }

const RADIUS = 70
const CHISINAU = { lat: 47.01, lon: 28.86 }
const SWAY = 0.35
const HERO_SCALE = 0.02
const SINK = 2
const WORLD_FROM = 0.4
const UP = new THREE.Vector3(0, 1, 0)

export const PIVOT = new THREE.Vector3(150, 0, -122)
export const scaleAt = (value: number) => HERO_SCALE ** (1 - value)
export const inWorld = (point: THREE.Vector3, scale: number) => point.clone().sub(PIVOT).multiplyScalar(scale).add(PIVOT)
export const fromWorld = (point: THREE.Vector3, scale: number) => point.clone().sub(PIVOT).divideScalar(scale).add(PIVOT)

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

const fading = (material: THREE.Material, from: number, to: number) => ({ material, from, to })

const rimMaterial = ({ color, base = 0x000000, power, side, additive, inner = false }: Rim) => new THREE.ShaderMaterial({
  uniforms: {
    color: { value: new THREE.Color(color) },
    base: { value: new THREE.Color(base) },
    power: { value: power },
    opacity: { value: 1 }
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
    uniform float opacity;
    varying vec3 vNormal;
    varying vec3 vView;
    void main() {
      float facing = min(abs(dot(normalize(vNormal), normalize(vView))), 1.0);
      float rim = ${inner ? 'pow(clamp(facing * 2.2, 0.0, 1.0), power) * 0.9' : 'pow(1.0 - facing, power)'};
      gl_FragColor = vec4(mix(base, color, rim), ${additive ? 'rim' : '1.0'} * opacity);
      #include <colorspace_fragment>
    }
  `,
  side,
  transparent: true,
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
    transparent: true,
    fog: false
  }))
}

const Pin = () => {
  const pin = new THREE.Group()
  const glow = new THREE.Color(0x67e8f9).multiplyScalar(4)
  const solid = () => new THREE.MeshBasicMaterial({ color: glow, transparent: true, fog: false })

  const head = new THREE.Mesh(new THREE.SphereGeometry(1.6, 16, 12), solid())
  head.position.y = 9

  const beam = new THREE.Mesh(new THREE.CylinderGeometry(0.25, 0.25, 9, 8), solid())
  beam.position.y = 4.5

  const ring = new THREE.Mesh(
    new THREE.RingGeometry(2.2, 2.8, 48),
    new THREE.MeshBasicMaterial({ color: glow, transparent: true, side: THREE.DoubleSide, fog: false })
  )
  ring.position.y = 0.3
  ring.rotation.x = -Math.PI / 2

  pin.add(head, beam, ring)
  return { pin, ring }
}

const smoothstep = (from: number, to: number, value: number) => THREE.MathUtils.smoothstep(value, from, to)

export const initializeGlobe = (scene: THREE.Scene, world: THREE.Object3D) => {
  const globe = new THREE.Group()
  const ocean = Ocean()
  const land = Land()
  const atmosphere = Atmosphere()
  globe.add(ocean, land, atmosphere)

  const { pin, ring } = Pin()
  pin.position.copy(PIVOT)
  scene.add(globe, pin)

  const align = new THREE.Quaternion().setFromUnitVectors(toSurface(CHISINAU.lat, CHISINAU.lon).normalize(), UP)
  const fades = [
    fading(ocean.material, 0.55, 0.9),
    fading(land.material, 0.55, 0.9),
    fading(atmosphere.material, 0.3, 0.7),
    ...pin.children.map(part => fading((part as THREE.Mesh).material as THREE.Material, 0.1, WORLD_FROM))
  ]

  return { globe, pin, ring, world, align, fades }
}

const spin = new THREE.Quaternion()

const setOpacity = (material: THREE.Material, opacity: number) => {
  if (material instanceof THREE.ShaderMaterial) {
    material.uniforms.opacity.value = opacity
  } else {
    material.opacity = opacity
  }
}

export const animateGlobe = (
  { globe, pin, ring, world, align, fades }: ReturnType<typeof initializeGlobe>,
  time: number
) => {
  const seconds = time / 1000
  const scale = scaleAt(descent.value)
  world.scale.setScalar(scale)
  world.position.copy(PIVOT).multiplyScalar(1 - scale)
  world.visible = descent.value > WORLD_FROM

  const growth = scale / HERO_SCALE
  globe.scale.setScalar(growth)
  globe.position.set(PIVOT.x, -(RADIUS * growth + SINK * scale), PIVOT.z)
  globe.quaternion.copy(spin.setFromAxisAngle(UP, Math.sin(seconds * 0.15) * SWAY)).multiply(align)
  globe.visible = descent.value < 0.9

  for (const { material, from, to } of fades) {
    setOpacity(material, 1 - smoothstep(from, to, descent.value))
  }
  pin.visible = descent.value < WORLD_FROM

  const pulse = (seconds * 0.6) % 1
  ring.scale.setScalar(1 + pulse * 3)
  const ringMaterial = ring.material as THREE.MeshBasicMaterial
  ringMaterial.opacity = (1 - pulse) * (1 - smoothstep(0.1, WORLD_FROM, descent.value))
}
