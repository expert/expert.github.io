import * as THREE from 'three'
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js'
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js'
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js'
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js'

const BLOOM = {
  strength: 0.35,
  radius: 0.35,
  threshold: 1.1
}

const SAMPLES = 4

const createComposer = (renderer: THREE.WebGLRenderer, scene: THREE.Scene, camera: THREE.Camera) => {
  const size = renderer.getSize(new THREE.Vector2())
  const target = new THREE.WebGLRenderTarget(size.x, size.y, { type: THREE.HalfFloatType, samples: SAMPLES })
  const composer = new EffectComposer(renderer, target)
  composer.addPass(new RenderPass(scene, camera))
  composer.addPass(new UnrealBloomPass(size, BLOOM.strength, BLOOM.radius, BLOOM.threshold))
  composer.addPass(new OutputPass())
  return composer
}

const drawHidden = (composer: EffectComposer, scene: THREE.Scene, camera: THREE.Camera, hidden: THREE.Object3D) => {
  const { renderer } = composer
  const culled: THREE.Object3D[] = []
  hidden.traverse(child => {
    if (child.frustumCulled) {
      child.frustumCulled = false
      culled.push(child)
    }
  })
  const target = renderer.getRenderTarget()
  const visible = hidden.visible
  hidden.visible = true
  renderer.shadowMap.needsUpdate = true
  renderer.setRenderTarget(composer.readBuffer)
  renderer.render(scene, camera)
  renderer.setRenderTarget(target)
  hidden.visible = visible
  culled.forEach(child => child.frustumCulled = true)
}

const warmUp = (composer: EffectComposer, scene: THREE.Scene, camera: THREE.Camera, hidden: THREE.Object3D) => {
  const { renderer } = composer
  const target = renderer.getRenderTarget()
  const visible = hidden.visible
  hidden.visible = true
  renderer.setRenderTarget(composer.readBuffer)
  const compiled = renderer.compileAsync(scene, camera)
  renderer.setRenderTarget(target)
  hidden.visible = visible
  return compiled.then(() => drawHidden(composer, scene, camera, hidden))
}

export { createComposer, warmUp }
