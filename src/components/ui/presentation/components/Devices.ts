import * as THREE from 'three'
import gsap from 'gsap'
import { watch } from 'vue'
import { storeToRefs, type StoreGeneric } from 'pinia'
import { loadModel, type SceneModel } from '../Loader'
import { DESK } from './Studio'
import CameraData from '../data/camera.json'

type Device = {
  model: THREE.Object3D
  screen: THREE.ShaderMaterial
  aspect: number
  video?: HTMLVideoElement
}

type Media = {
  texture: THREE.Texture
  aspect: number
  video?: HTMLVideoElement
}

const VIEW = CameraData[4].position
const LAPTOP = DESK.clone().add(new THREE.Vector3(0.25, 0, 0.3))
const LAPTOP_SIZE = 0.4
const STAND = DESK.clone().add(new THREE.Vector3(0, 0, -0.85))
const PHONE_SIZE = 0.052
const PHONE_TILT = 0.3
const STAND_COLOR = 0xb9bdc7
const ANISOTROPY = 8
const GLASS_OPACITY = 0.12
const PHONE = window.matchMedia('(max-width: 760px)')

const SCREEN_LEVEL = 0.85

const screenMaterial = () => new THREE.ShaderMaterial({
  uniforms: {
    map: { value: null },
    fit: { value: new THREE.Vector2(1, 1) },
    level: { value: SCREEN_LEVEL }
  },
  vertexShader: `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
  `,
  fragmentShader: `
    uniform sampler2D map;
    uniform vec2 fit;
    uniform float level;
    varying vec2 vUv;
    void main() {
      vec2 uv = (vec2(vUv.x, 1.0 - vUv.y) - 0.5) / fit + 0.5;
      vec2 edge = fwidth(uv);
      vec2 mask = smoothstep(-edge, edge, uv) * (1.0 - smoothstep(1.0 - edge, 1.0 + edge, uv));
      float inside = mask.x * mask.y;
      gl_FragColor = vec4(texture2D(map, clamp(uv, 0.0, 1.0)).rgb * inside * level, 1.0);
      #include <colorspace_fragment>
    }
  `
})

const clearGlass = (material: THREE.MeshPhysicalMaterial) => {
  material.transmission = 0
  material.transparent = true
  material.opacity = GLASS_OPACITY
  material.depthWrite = false
}

const loadDevice = async (url: string, screenName: string, aspect: number, lift = 0): Promise<Device> => {
  const { scene: model } = await loadModel(url) as SceneModel
  const screen = screenMaterial()
  model.traverse(child => {
    if (child instanceof THREE.Mesh && child.name === screenName) {
      child.material = screen
      child.position.z += lift
    } else if (child instanceof THREE.Mesh && child.material instanceof THREE.MeshPhysicalMaterial && child.material.transmission > 0) {
      clearGlass(child.material)
    }
  })
  return { model, screen, aspect }
}

const loadVideo = (src: string) => new Promise<Media>((resolve, reject) => {
  const video = document.createElement('video')
  video.muted = true
  video.loop = true
  video.playsInline = true
  video.preload = 'auto'
  video.addEventListener('loadeddata', () => {
    const texture = new THREE.VideoTexture(video)
    texture.colorSpace = THREE.SRGBColorSpace
    texture.generateMipmaps = true
    texture.minFilter = THREE.LinearMipmapLinearFilter
    texture.anisotropy = ANISOTROPY
    resolve({ texture, aspect: video.videoWidth / video.videoHeight, video })
  }, { once: true })
  video.addEventListener('error', reject, { once: true })
  video.src = src
})

const loadImage = async (src: string): Promise<Media> => {
  const texture = await new THREE.TextureLoader().loadAsync(src)
  texture.colorSpace = THREE.SRGBColorSpace
  texture.anisotropy = ANISOTROPY
  return { texture, aspect: texture.image.width / texture.image.height }
}

const cache = new Map<string, Promise<Media>>()

const loadMedia = (src: string) => {
  if (!cache.has(src)) {
    cache.set(src, src.endsWith('.mp4') ? loadVideo(src) : loadImage(src))
  }
  return cache.get(src)!
}

const fitTo = (device: Device, media: Media) => {
  const ratio = media.aspect / device.aspect
  device.screen.uniforms.map.value = media.texture
  device.screen.uniforms.fit.value.set(Math.min(1, ratio), Math.min(1, 1 / ratio))
}

const lockScreen = (aspect: number): Media => {
  const canvas = document.createElement('canvas')
  canvas.width = 480
  canvas.height = Math.round(480 / aspect)
  const context = canvas.getContext('2d')!
  const gradient = context.createLinearGradient(0, 0, 0, canvas.height)
  gradient.addColorStop(0, '#2b3a66')
  gradient.addColorStop(1, '#0b1022')
  context.fillStyle = gradient
  context.fillRect(0, 0, canvas.width, canvas.height)
  context.textAlign = 'center'
  context.fillStyle = '#ffffff'
  context.font = `300 132px ${getComputedStyle(document.body).fontFamily}`
  context.fillText('9:41', canvas.width / 2, canvas.height * 0.27)
  context.fillStyle = '#67e8f9'
  context.font = `600 30px ${getComputedStyle(document.body).fontFamily}`
  context.fillText('CodeFantasy Games', canvas.width / 2, canvas.height * 0.33)
  const texture = new THREE.CanvasTexture(canvas)
  texture.colorSpace = THREE.SRGBColorSpace
  return { texture, aspect }
}

const box = (width: number, height: number, depth: number, material: THREE.Material) =>
  new THREE.Mesh(new THREE.BoxGeometry(width, height, depth), material)

const facing = (point: THREE.Vector3) => Math.atan2(VIEW.x - point.x, VIEW.z - point.z)

const placeLaptop = (laptop: Device) => {
  laptop.model.scale.setScalar(LAPTOP_SIZE)
  laptop.model.rotation.y = facing(LAPTOP)
  laptop.model.position.copy(LAPTOP)
  laptop.model.position.y += LAPTOP.y - new THREE.Box3().setFromObject(laptop.model).min.y
  return laptop.model
}

const placePhone = (phone: Device) => {
  const metal = new THREE.MeshStandardMaterial({ color: STAND_COLOR, metalness: 0.8, roughness: 0.35 })
  const stand = new THREE.Group()
  const cradle = new THREE.Group()
  const base = box(0.32, 0.02, 0.3, metal)
  base.position.set(0, 0.01, -0.06)
  const back = box(0.28, 0.4, 0.02, metal)
  back.position.set(0, 0.22, -0.03)
  const lip = box(0.3, 0.035, 0.02, metal)
  lip.position.set(0, 0.035, 0.03)
  phone.model.scale.setScalar(PHONE_SIZE)
  phone.model.position.set(0, 0.035, 0)
  cradle.position.y = 0.02
  cradle.rotation.x = -PHONE_TILT
  cradle.add(back, lip, phone.model)
  stand.add(base, cradle)
  stand.rotation.y = facing(STAND)
  stand.position.copy(STAND)
  return stand
}

const switchOn = (device: Device, media: Media) => {
  const { level } = device.screen.uniforms
  gsap.timeline()
    .to(level, { value: 0, duration: 0.15, ease: 'power1.in', onComplete: () => fitTo(device, media) })
    .to(level, { value: SCREEN_LEVEL, duration: 0.45, ease: 'power2.out' })
}

export const initializeDevices = (world: THREE.Object3D, store: StoreGeneric) => {
  const { media } = storeToRefs(store)
  const devices = Promise.all([
    loadDevice('/assets/models/macbook.glb', 'Display', 3.5 / 2.2),
    loadDevice('/assets/models/smartphone.glb', 'Plane001', 5.31 / 11.07, 0.1)
  ])

  let request = 0

  const show = async (src: string) => {
    if (PHONE.matches) {
      return
    }
    const ticket = ++request
    const [[laptop, phone], next] = await Promise.all([devices, loadMedia(src)])
    if (ticket !== request) {
      return
    }
    const device = next.aspect < 1 ? phone : laptop
    if (device.video !== next.video) {
      device.video?.pause()
    }
    device.video = next.video
    device.video?.play()
    switchOn(device, next)
  }

  watch(media, show)
  PHONE.addEventListener('change', () => show(media.value))

  return devices.then(([laptop, phone]) => {
    fitTo(phone, lockScreen(phone.aspect))
    world.add(placeLaptop(laptop), placePhone(phone))
    show(media.value)
  })
}
