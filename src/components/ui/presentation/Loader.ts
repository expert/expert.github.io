import { AnimationClip, Camera, Group, Object3DEventMap } from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import * as THREE from 'three'

// Instantiate a loader
const loader = new GLTFLoader();
loader.setMeshoptDecoder(MeshoptDecoder);

// Optional: Provide a DRACOLoader instance to decode compressed mesh data
// const dracoLoader = new DRACOLoader();
// dracoLoader.setDecoderPath( '/examples/jsm/libs/draco/' );
// loader.setDRACOLoader( dracoLoader );
export type SceneModel = {
  scene: THREE.Mesh,
  animations: AnimationClip[],
  cameras: Camera[],
  assets: unknown
}

const toFloat = (attribute: THREE.BufferAttribute | THREE.InterleavedBufferAttribute) => {
  const { count, itemSize } = attribute
  const values = new Float32Array(count * itemSize)
  for (let i = 0; i < count; i++) {
    for (let k = 0; k < itemSize; k++) {
      values[i * itemSize + k] = attribute.getComponent(i, k)
    }
  }
  return new THREE.BufferAttribute(values, itemSize)
}

const unpack = (scene: THREE.Object3D) => scene.traverse(child => {
  if (child instanceof THREE.Mesh) {
    const geometry = child.geometry as THREE.BufferGeometry
    Object.entries(geometry.attributes)
      .filter(([name, attribute]) => name !== 'skinIndex' && !(attribute.array instanceof Float32Array))
      .forEach(([name, attribute]) => geometry.setAttribute(name, toFloat(attribute)))
  }
})

// Load a glTF resource
const loadModel = (url: string, onProgress?: (loaded: number) => void) => {
  return new Promise((resolve, reject) => {
    loader.load(
      url,
      // on Load
      (gltf) => {
        unpack(gltf.scene)
        const model = {
          scene: gltf.scene,
          animations: gltf.animations,
          cameras: gltf.cameras,
          asset: gltf.asset
        }
        resolve(model)
      },
      // onProgress
      (xhr) => {
        if (onProgress && xhr.lengthComputable) {
          onProgress(Math.min(xhr.loaded / xhr.total, 1))
        }
      },
      // onError
      (error) => {
        reject(new Error('An error occurred while loading the model.'))
      }
    )
  })
}

export { loadModel }