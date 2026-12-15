import * as THREE from 'three'

let texture: THREE.Texture | undefined

const glowTexture = () => {
  if (texture) {
    return texture
  }
  const size = 64
  const canvas = document.createElement('canvas')
  canvas.width = size
  canvas.height = size
  const context = canvas.getContext('2d')!
  const gradient = context.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2)
  gradient.addColorStop(0, 'rgba(255, 255, 255, 1)')
  gradient.addColorStop(0.2, 'rgba(255, 255, 255, 0.8)')
  gradient.addColorStop(0.5, 'rgba(255, 255, 255, 0.22)')
  gradient.addColorStop(1, 'rgba(255, 255, 255, 0)')
  context.fillStyle = gradient
  context.fillRect(0, 0, size, size)
  texture = new THREE.CanvasTexture(canvas)
  texture.colorSpace = THREE.SRGBColorSpace
  return texture
}

const Halo = (color: THREE.ColorRepresentation, size: number) => {
  const halo = new THREE.Sprite(new THREE.SpriteMaterial({
    map: glowTexture(),
    color,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    fog: false
  }))
  halo.scale.setScalar(size)
  return halo
}

const beamTexture = () => {
  const width = 64
  const height = 128
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  const context = canvas.getContext('2d')!
  const image = context.createImageData(width, height)
  for (let y = 0; y < height; y++) {
    const along = y / (height - 1)
    const spread = 0.3 + 0.7 * along
    const strength = THREE.MathUtils.smoothstep(along, 0, 0.12) * (1 - along) ** 1.6
    for (let x = 0; x < width; x++) {
      const across = Math.abs(x / (width - 1) - 0.5) * 2 / spread
      const edge = 1 - THREE.MathUtils.smoothstep(across, 0.35, 1)
      const offset = ((height - 1 - y) * width + x) * 4
      image.data.set([255, 255, 255, Math.round(255 * strength * edge)], offset)
    }
  }
  context.putImageData(image, 0, 0)
  const beam = new THREE.CanvasTexture(canvas)
  beam.colorSpace = THREE.SRGBColorSpace
  return beam
}

export { glowTexture, Halo, beamTexture }
