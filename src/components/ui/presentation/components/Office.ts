import * as THREE from 'three'
import gsap from 'gsap'
import { watch } from 'vue'
import { storeToRefs, type StoreGeneric } from 'pinia'
import { DATA } from '@/data/resume'

type Work = typeof DATA.work[number]
type Logo = { canvas: HTMLCanvasElement, x: number, y: number, width: number, height: number }
type Sign = {
  company: string
  href: string
  mesh: THREE.Mesh
  face: THREE.MeshBasicMaterial
  side: THREE.MeshBasicMaterial
  halo: THREE.MeshBasicMaterial
  glow: { value: number }
}

type Parts = {
  plate: THREE.BufferGeometry
  backlight: THREE.BufferGeometry
  glow: THREE.Texture
}

const WALL = { x: 28.5, z: -140.31 }
const FLOORS = [16.1, 20.42, 25, 29.75, 34.67, 39.27, 43.99]
const EXPERIENCE = 3

const SIGN_WIDTH = 8
const SIGN_HEIGHT = 3
const SIGN_DEPTH = 0.2
const PULL = 0.3

const TEXTURE_WIDTH = 1024
const TEXTURE_HEIGHT = TEXTURE_WIDTH * SIGN_HEIGHT / SIGN_WIDTH
const PADDING = 48
const GAP = 36
const RADIUS = 40
const LOGO_SIZE = 512
const WORDMARK = 2.4
const WORDMARK_HEIGHT = 0.62
const LOGO_HEIGHT = 0.8
const NAME_SIZE = 112
const NAME_MIN = 40
const LINE_HEIGHT = 1.08
const PLATE = '#f5f2ec'
const INK = '#1e2a4a'
const SIDE = new THREE.Color(PLATE).multiplyScalar(0.82)
const ANISOTROPY = 8

const CORNER = RADIUS * SIGN_WIDTH / TEXTURE_WIDTH
const CORNER_SEGMENTS = 12

const DIM = 0.72
const LIT = 1
const GLOW = 1.2
const GLOW_BLUR = 0.6
const GLOW_PIXELS = 64
const GLOW_COLOR = new THREE.Color(0x67e8f9).multiplyScalar(2.4)
const DRAG = 5

const endOf = (work: Work) => work.end ? Number(work.end) : Infinity
const byTenure = (a: Work, b: Work) => endOf(a) - endOf(b) || Number(a.start) - Number(b.start)

const loadImage = (src: string) => new Promise<HTMLImageElement>((resolve, reject) => {
  const image = new Image()
  image.onload = () => resolve(image)
  image.onerror = () => reject(new Error(`Logo ${src} did not load`))
  image.src = src
})

const isBlank = (data: Uint8ClampedArray, offset: number) =>
  data[offset + 3] < 16 || (data[offset] > 240 && data[offset + 1] > 240 && data[offset + 2] > 240)

const trimmedLogo = (image: HTMLImageElement): Logo => {
  const scale = LOGO_SIZE / Math.max(image.naturalWidth, image.naturalHeight)
  const canvas = document.createElement('canvas')
  canvas.width = Math.round(image.naturalWidth * scale)
  canvas.height = Math.round(image.naturalHeight * scale)
  const context = canvas.getContext('2d', { willReadFrequently: true })!
  context.drawImage(image, 0, 0, canvas.width, canvas.height)
  const { data } = context.getImageData(0, 0, canvas.width, canvas.height)

  const box = { left: canvas.width, top: canvas.height, right: 0, bottom: 0 }
  for (let y = 0; y < canvas.height; y++) {
    for (let x = 0; x < canvas.width; x++) {
      if (!isBlank(data, (y * canvas.width + x) * 4)) {
        box.left = Math.min(box.left, x)
        box.right = Math.max(box.right, x)
        box.top = Math.min(box.top, y)
        box.bottom = Math.max(box.bottom, y)
      }
    }
  }
  return { canvas, x: box.left, y: box.top, width: box.right - box.left + 1, height: box.bottom - box.top + 1 }
}

const drawLogo = (context: CanvasRenderingContext2D, logo: Logo, x: number, y: number, height: number) => {
  const width = height * logo.width / logo.height
  context.drawImage(logo.canvas, logo.x, logo.y, logo.width, logo.height, x, y, width, height)
  return width
}

const nameLines = (name: string) => {
  const breaks = [...name.matchAll(/ |(?<=[a-z])(?=[A-Z])/g)].map(match => match.index!)
  if (!breaks.length) {
    return [name]
  }
  const middle = name.length / 2
  const at = breaks.reduce((best, index) => Math.abs(index - middle) < Math.abs(best - middle) ? index : best)
  return [name.slice(0, at), name.slice(at).trim()]
}

const fitName = (context: CanvasRenderingContext2D, lines: string[], width: number, height: number, font: string) => {
  const fits = (size: number) => {
    context.font = `700 ${size}px ${font}`
    return lines.every(line => context.measureText(line).width <= width) && lines.length * size * LINE_HEIGHT <= height
  }
  let size = NAME_SIZE
  while (!fits(size) && size > NAME_MIN) {
    size -= 2
  }
  return size
}

const signTexture = (logo: Logo, name: string) => {
  const canvas = document.createElement('canvas')
  canvas.width = TEXTURE_WIDTH
  canvas.height = TEXTURE_HEIGHT
  const context = canvas.getContext('2d')!
  const inner = { width: TEXTURE_WIDTH - PADDING * 2, height: TEXTURE_HEIGHT - PADDING * 2 }
  const aspect = logo.width / logo.height

  context.fillStyle = PLATE
  context.fillRect(0, 0, TEXTURE_WIDTH, TEXTURE_HEIGHT)

  if (aspect >= WORDMARK) {
    const height = Math.min(inner.height * WORDMARK_HEIGHT, inner.width / aspect)
    const width = height * aspect
    drawLogo(context, logo, (TEXTURE_WIDTH - width) / 2, (TEXTURE_HEIGHT - height) / 2, height)
  } else {
    const height = Math.min(inner.height * LOGO_HEIGHT, inner.width * 0.4 / aspect)
    const width = drawLogo(context, logo, PADDING, (TEXTURE_HEIGHT - height) / 2, height)
    const lines = nameLines(name)
    const font = getComputedStyle(document.body).fontFamily
    const size = fitName(context, lines, inner.width - width - GAP, inner.height, font)
    const top = TEXTURE_HEIGHT / 2 - (lines.length - 1) * size * LINE_HEIGHT / 2
    context.fillStyle = INK
    context.textBaseline = 'middle'
    lines.forEach((line, i) => context.fillText(line, PADDING + width + GAP, top + i * size * LINE_HEIGHT))
  }

  const texture = new THREE.CanvasTexture(canvas)
  texture.colorSpace = THREE.SRGBColorSpace
  texture.anisotropy = ANISOTROPY
  return texture
}

const roundedRect = (width: number, height: number, radius: number) => {
  const [left, right, bottom, top] = [-width / 2, width / 2, -height / 2, height / 2]
  const shape = new THREE.Shape()
  shape.moveTo(left + radius, bottom)
  shape.lineTo(right - radius, bottom)
  shape.absarc(right - radius, bottom + radius, radius, -Math.PI / 2, 0)
  shape.lineTo(right, top - radius)
  shape.absarc(right - radius, top - radius, radius, 0, Math.PI / 2)
  shape.lineTo(left + radius, top)
  shape.absarc(left + radius, top - radius, radius, Math.PI / 2, Math.PI)
  shape.lineTo(left, bottom + radius)
  shape.absarc(left + radius, bottom + radius, radius, Math.PI, Math.PI * 1.5)
  return shape
}

const plateGeometry = () => {
  const geometry = new THREE.ExtrudeGeometry(roundedRect(SIGN_WIDTH, SIGN_HEIGHT, CORNER), {
    depth: SIGN_DEPTH,
    bevelEnabled: false,
    curveSegments: CORNER_SEGMENTS
  })
  geometry.translate(0, 0, -SIGN_DEPTH / 2)
  const position = geometry.getAttribute('position')
  const uv = geometry.getAttribute('uv')
  for (let i = 0; i < uv.count; i++) {
    uv.setXY(i, position.getX(i) / SIGN_WIDTH + 0.5, position.getY(i) / SIGN_HEIGHT + 0.5)
  }
  return geometry
}

const glowTexture = () => {
  const canvas = document.createElement('canvas')
  canvas.width = (SIGN_WIDTH + GLOW * 2) * GLOW_PIXELS
  canvas.height = (SIGN_HEIGHT + GLOW * 2) * GLOW_PIXELS
  const context = canvas.getContext('2d')!
  context.shadowColor = '#fff'
  context.shadowBlur = GLOW_BLUR * GLOW_PIXELS
  context.fillStyle = '#fff'
  context.beginPath()
  context.roundRect(GLOW * GLOW_PIXELS, GLOW * GLOW_PIXELS, SIGN_WIDTH * GLOW_PIXELS, SIGN_HEIGHT * GLOW_PIXELS, CORNER * GLOW_PIXELS)
  context.fill()
  return new THREE.CanvasTexture(canvas)
}

const paint = (sign: Sign, floor: number) => {
  const level = THREE.MathUtils.lerp(DIM, LIT, sign.glow.value)
  sign.face.color.setScalar(level)
  sign.side.color.copy(SIDE).multiplyScalar(level)
  sign.halo.opacity = sign.glow.value
  sign.mesh.position.set(WALL.x, floor, WALL.z + SIGN_DEPTH / 2 + PULL * sign.glow.value)
}

const createSign = async (work: Work, floor: number, parts: Parts): Promise<Sign> => {
  const logo = trimmedLogo(await loadImage(work.logoUrl))
  const face = new THREE.MeshBasicMaterial({ map: signTexture(logo, work.company), color: DIM })
  const side = new THREE.MeshBasicMaterial({ color: SIDE })
  const mesh = new THREE.Mesh(parts.plate, [face, side])
  const halo = new THREE.MeshBasicMaterial({
    map: parts.glow,
    color: GLOW_COLOR,
    transparent: true,
    opacity: 0,
    depthWrite: false,
    blending: THREE.AdditiveBlending
  })
  const backlight = new THREE.Mesh(parts.backlight, halo)
  backlight.position.z = -SIGN_DEPTH / 2 - 0.02
  mesh.add(backlight)
  mesh.name = `SIGN_${work.company}`
  const sign = { company: work.company, href: work.href, mesh, face, side, halo, glow: { value: 0 } }
  paint(sign, floor)
  return sign
}

const isInterface = (target: EventTarget | null) =>
  target instanceof Element && !!target.closest('.panel, header, nav, a, button')

const initializeOffice = async (
  city: THREE.Object3D,
  camera: THREE.PerspectiveCamera,
  canvas: HTMLCanvasElement,
  store: StoreGeneric
) => {
  await document.fonts.ready
  const parts = {
    plate: plateGeometry(),
    backlight: new THREE.PlaneGeometry(SIGN_WIDTH + GLOW * 2, SIGN_HEIGHT + GLOW * 2),
    glow: glowTexture()
  }
  const works = [...DATA.work].filter(work => work.logoUrl).sort(byTenure)
  const signs = await Promise.all(works.map((work, i) => createSign(work, FLOORS[i], parts)))
  signs.forEach(sign => city.add(sign.mesh))

  const { step, office } = storeToRefs(store)
  const raycaster = new THREE.Raycaster()
  const pointer = new THREE.Vector2()
  const press = new THREE.Vector2()
  let hovered: Sign | undefined

  const pick = (event: PointerEvent) => {
    if (step.value !== EXPERIENCE || isInterface(event.target)) {
      return undefined
    }
    const rect = canvas.getBoundingClientRect()
    pointer.set(
      (event.clientX - rect.left) / rect.width * 2 - 1,
      -(event.clientY - rect.top) / rect.height * 2 + 1
    )
    raycaster.setFromCamera(pointer, camera)
    const [hit] = raycaster.intersectObjects(signs.map(sign => sign.mesh), false)
    return signs.find(sign => sign.mesh === hit?.object)
  }

  window.addEventListener('pointermove', event => {
    const sign = pick(event)
    if (sign === hovered) {
      return
    }
    hovered = sign
    document.body.style.cursor = sign ? 'pointer' : ''
    store.setOffice(sign?.company ?? null)
  })

  window.addEventListener('pointerdown', event => press.set(event.clientX, event.clientY))

  window.addEventListener('click', event => {
    if (hovered && press.distanceTo(new THREE.Vector2(event.clientX, event.clientY)) < DRAG) {
      window.open(hovered.href, '_blank', 'noopener')
    }
  })

  watch(office, company => {
    signs.forEach((sign, i) => {
      gsap.to(sign.glow, {
        value: sign.company === company ? 1 : 0,
        duration: 0.35,
        ease: 'power2.out',
        overwrite: true,
        onUpdate: () => paint(sign, FLOORS[i])
      })
    })
  })
}

export { initializeOffice }
