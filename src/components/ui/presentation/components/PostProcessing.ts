import * as THREE from 'three'
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js'
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js'
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js'
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js'
import { GTAOPass } from 'three/addons/postprocessing/GTAOPass.js'

const BLOOM = {
  strength: 0.35,
  radius: 0.35,
  threshold: 1.1
}

const SAMPLES = 4

const OCCLUSION = {
  radius: 6,
  distanceExponent: 1.5,
  thickness: 6,
  scale: 1.3,
  samples: 16
}
const OCCLUSION_STRENGTH = 0.9
const PHONE = window.matchMedia('(max-width: 760px)')

const Occlusion = (scene: THREE.Scene, camera: THREE.Camera, size: THREE.Vector2) => {
  const pass = new GTAOPass(scene, camera, size.x, size.y)
  pass.updateGtaoMaterial(OCCLUSION)
  pass.blendIntensity = OCCLUSION_STRENGTH
  return pass
}

const createComposer = (renderer: THREE.WebGLRenderer, scene: THREE.Scene, camera: THREE.Camera) => {
  const size = renderer.getSize(new THREE.Vector2())
  const target = new THREE.WebGLRenderTarget(size.x, size.y, { type: THREE.HalfFloatType, samples: SAMPLES })
  const composer = new EffectComposer(renderer, target)
  composer.addPass(new RenderPass(scene, camera))
  if (!PHONE.matches) {
    composer.addPass(Occlusion(scene, camera, size))
  }
  composer.addPass(new UnrealBloomPass(size, BLOOM.strength, BLOOM.radius, BLOOM.threshold))
  composer.addPass(new OutputPass())
  return composer
}

export { createComposer }
