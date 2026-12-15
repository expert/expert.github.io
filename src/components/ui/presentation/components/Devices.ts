import * as THREE from 'three'
import gsap from 'gsap'
import { watch } from 'vue'
import { storeToRefs, type StoreGeneric } from 'pinia'
import { loadModel, type SceneModel } from '../Loader'
import CameraData from '../data/camera.json'

type Device = {
  model: THREE.Object3D
  screen: THREE.ShaderMaterial
  size: number
  aspect: number
}

type Media = {
  texture: THREE.Texture
  aspect: number
  video?: HTMLVideoElement
}

const TABLE = new THREE.Vector3(-143, 1.92, 261)
const VIEW = CameraData[4]
const ANISOTROPY = 8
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
      float inside = step(0.0, uv.x) * step(uv.x, 1.0) * step(0.0, uv.y) * step(uv.y, 1.0);
      gl_FragColor = vec4(texture2D(map, clamp(uv, 0.0, 1.0)).rgb * inside * level, 1.0);
      #include <colorspace_fragment>
    }
  `
})

const loadDevice = async (url: string, screenName: string, size: number, aspect: number, lift = 0): Promise<Device> => {
  const { scene: model } = await loadModel(url) as SceneModel
  const screen = screenMaterial()
  model.traverse(child => {
    if (child instanceof THREE.Mesh && child.name === screenName) {
      child.material = screen
      child.position.z += lift
    }
  })
  model.scale.setScalar(0)
  model.visible = false
  return { model, screen, size, aspect }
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

const place = (device: Device) => {
  device.model.position.copy(TABLE)
  device.model.rotation.y = Math.atan2(VIEW.position.x - VIEW.lookAt.x, VIEW.position.z - VIEW.lookAt.z)
}

const swap = (from: Device | undefined, to: Device) => {
  const timeline = gsap.timeline()
  if (from && from !== to) {
    timeline.to(from.model.scale, { x: 0, y: 0, z: 0, duration: 0.25, ease: 'power2.in', onComplete: () => { from.model.visible = false } })
  }
  if (from !== to) {
    to.model.visible = true
    timeline.to(to.model.scale, { x: to.size, y: to.size, z: to.size, duration: 0.4, ease: 'back.out(1.6)' })
  }
}

export const initializeDevices = (world: THREE.Object3D, store: StoreGeneric) => {
  const { media } = storeToRefs(store)
  const devices = Promise.all([
    loadDevice('/assets/models/macbook.glb', 'Display', 0.45, 3.5 / 2.2),
    loadDevice('/assets/models/smartphone.glb', 'Plane001', 0.09, 5.31 / 11.07, 0.1)
  ])

  let shown: Device | undefined
  let playing: HTMLVideoElement | undefined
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
    playing?.pause()
    playing = next.video
    playing?.play()

    if (device === shown) {
      fitTo(device, next)
      return
    }
    fitTo(device, next)
    swap(shown, device)
    shown = device
  }

  devices.then(loaded => {
    loaded.forEach(device => {
      place(device)
      world.add(device.model)
    })
    show(media.value)
  })

  watch(media, show)
  PHONE.addEventListener('change', () => show(media.value))
}
