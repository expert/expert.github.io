import * as THREE from 'three'

const ROOF = new THREE.Vector3(158.5, 18, -115)
const GLOW = new THREE.Color(0x67e8f9).multiplyScalar(3)
const PORCH = new THREE.Vector3(170, 7, -100)

const labelTexture = () => {
  const canvas = document.createElement('canvas')
  canvas.width = 640
  canvas.height = 200
  const context = canvas.getContext('2d')!
  context.fillStyle = 'rgba(6, 8, 20, 0.82)'
  context.strokeStyle = 'rgba(103, 232, 249, 0.9)'
  context.lineWidth = 4
  context.beginPath()
  context.roundRect(4, 4, 632, 192, 36)
  context.fill()
  context.stroke()
  context.textAlign = 'center'
  context.fillStyle = '#67e8f9'
  context.font = '600 34px Inter, system-ui, sans-serif'
  context.letterSpacing = '8px'
  context.fillText('HOME · CHIȘINĂU', 320, 78)
  context.fillStyle = '#ffffff'
  context.font = '700 58px Inter, system-ui, sans-serif'
  context.letterSpacing = '0px'
  context.fillText('Alexei Cernobai', 320, 150)
  const texture = new THREE.CanvasTexture(canvas)
  texture.colorSpace = THREE.SRGBColorSpace
  texture.anisotropy = 4
  return texture
}

const Label = () => {
  const label = new THREE.Sprite(new THREE.SpriteMaterial({ map: labelTexture(), fog: false }))
  label.scale.set(19, 6, 1)
  label.position.copy(ROOF).add(new THREE.Vector3(0, 15, 0))
  return label
}

const Beam = () => {
  const beam = new THREE.Mesh(
    new THREE.CylinderGeometry(0.14, 0.14, 10, 8),
    new THREE.MeshBasicMaterial({ color: GLOW, fog: false })
  )
  beam.position.copy(ROOF).add(new THREE.Vector3(0, 7, 0))
  return beam
}

const Ring = () => {
  const ring = new THREE.Mesh(
    new THREE.RingGeometry(1.2, 1.5, 40).rotateX(-Math.PI / 2),
    new THREE.MeshBasicMaterial({ color: GLOW, transparent: true, side: THREE.DoubleSide, fog: false })
  )
  ring.position.copy(ROOF).add(new THREE.Vector3(0, 2.6, 0))
  return ring
}

const Porch = () => {
  const light = new THREE.PointLight(0xffb36b, 260, 34)
  light.position.copy(PORCH)
  return light
}

export const initializeHome = (world: THREE.Object3D) => {
  const ring = Ring()
  world.add(Label(), Beam(), ring, Porch())
  return { ring }
}

export const animateHome = ({ ring }: ReturnType<typeof initializeHome>, time: number) => {
  const pulse = (time / 1000 * 0.6) % 1
  ring.scale.setScalar(1 + pulse * 2.5)
  const material = ring.material as THREE.MeshBasicMaterial
  material.opacity = 1 - pulse
}
