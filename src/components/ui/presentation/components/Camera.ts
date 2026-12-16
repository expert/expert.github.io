import {  isNone, Option, some } from '@/lib/functional/option';
import * as THREE from 'three'
import gsap from 'gsap';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { GUI } from 'three/addons/libs/lil-gui.module.min.js';
import CameraData from '@/components/ui/presentation/data/camera.json'
import { none } from '@/lib/functional/option';
import { type StoreGeneric, storeToRefs } from 'pinia';
import { watch } from 'vue';
import { descent, scaleAt, inWorld, fromWorld } from './Globe';

type Point3D = {
  x: number,
  y: number,
  z: number
}
type CameraStep = {
  position: Point3D,
  lookAt: Point3D,
  fov?: number,
  through?: Point3D[]
}
type CameraInfo = {
  getStep: (step: number) => Option<CameraStep>
}

const cameraInfo = (data: CameraStep[]): Option<CameraInfo> => {
  if(!Array.isArray(data)) {
    return none
  }
  return some({
    getStep: (step: number) => {
      return data[step] ? some(data[step]) : none
    }
  })
}

// const createGUI = function(camera: THREE.PerspectiveCamera, gui: GUI): void {
//   const cameraParams = {
//     positionX: camera.position.x,
//     positionY: camera.position.y,
//     positionZ: camera.position.z,
//     lookAtX: 0,
//     lookAtY: 0,
//     lookAtZ: 0,
//     fov: camera.fov, // Field of view
//     aspect: camera.aspect, // Aspect ratio
//     near: camera.near, // Near plane
//     far: camera.far,   // Far plane
//   };
//   // Update camera parameters
//   const updateCamera = () => {
//     camera.position.set(cameraParams.positionX, cameraParams.positionY, cameraParams.positionZ);

//     // Update the camera frustum parameters
//     camera.fov = cameraParams.fov;
//     camera.aspect = cameraParams.aspect;
//     camera.near = cameraParams.near;
//     camera.far = cameraParams.far;

//     // Update camera projection matrix after changing FOV, aspect, near, or far
//     camera.updateProjectionMatrix();

//     // Update where the camera is looking
//     const lookAtTarget = new THREE.Vector3(cameraParams.lookAtX, cameraParams.lookAtY, cameraParams.lookAtZ);
//     camera.lookAt(lookAtTarget);
//   };

//   // GUI controls for camera position
//   gui.add(cameraParams, 'positionX', -100, 100).onChange(updateCamera).name('Position X');
//   gui.add(cameraParams, 'positionY', -100, 100).onChange(updateCamera).name('Position Y');
//   gui.add(cameraParams, 'positionZ', -100, 100).onChange(updateCamera).name('Position Z');

//   // GUI controls for camera lookAt target
//   gui.add(cameraParams, 'lookAtX', -100, 100).onChange(updateCamera).name('LookAt X');
//   gui.add(cameraParams, 'lookAtY', -100, 100).onChange(updateCamera).name('LookAt Y');
//   gui.add(cameraParams, 'lookAtZ', -100, 100).onChange(updateCamera).name('LookAt Z');

//   // GUI controls for camera frustum (FOV, aspect ratio, near and far clipping planes)
//   gui.add(cameraParams, 'fov', 1, 180).onChange(updateCamera).name('Field of View');
//   gui.add(cameraParams, 'aspect', 0.1, 4).onChange(updateCamera).name('Aspect Ratio');
//   gui.add(cameraParams, 'near', 0.1, 50).onChange(updateCamera).name('Near Plane');
//   gui.add(cameraParams, 'far', 50, 2000).onChange(updateCamera).name('Far Plane');
  
// }

const createCameraPerspective = function(): THREE.PerspectiveCamera {
  const { position } = CameraData[0]
  const camera = new THREE.PerspectiveCamera( JOURNEY_FOV, window.innerWidth / window.innerHeight, 0.1, 3000 );
  camera.position.set(position.x, position.y, position.z)

  return camera
}

const cameraManager = (steps: Option<CameraInfo>, movement: (step: number) => void) => {
  const createManager = (currentStep: number, animationState: string) => ({
    animationState,
    currentStep,
    movement,
    getStep: () => currentStep,
    getStepInfo: () => (!isNone(steps) ? steps.value.getStep(currentStep) : none),
    setCurrentStep: (step: number) => createManager(step, 'update')
  });

  return createManager(0, 'start');
};

const initializeCamera = (
  scene: THREE.Scene, 
  renderer: THREE.WebGLRenderer,
  panelGUI: GUI | undefined,
  store: StoreGeneric,
  ready: Promise<void>
): { 
  camera: THREE.PerspectiveCamera,
  manager: ReturnType<typeof cameraManager>
}=> {
	
  const camera = createCameraPerspective()
	const controls = new OrbitControls( camera, renderer.domElement );
  const { lookAt } = CameraData[0]
  controls.target.set(lookAt.x, lookAt.y, lookAt.z)
  controls.update()
  const cameraSteps = cameraInfo(CameraData)

  const cameraFlow = movementCamera(camera, controls, cameraSteps, ready);
  const manager = cameraManager(cameraSteps, cameraFlow);
  const { step } = storeToRefs(store) 

  watch(step, () => {
    const updatedManager = manager.setCurrentStep(step.value);
    updatedManager.movement(step.value);
  })

  // createGUI(camera, panelGUI)

  return { camera, manager }
}
const animateCamera = (
  { component, composer } : { component: {camera: THREE.PerspectiveCamera, manager: any}, composer: EffectComposer } , 
  time: number
): void => {
  // Create a target distance from the camera to calculate the lookAt point
  // const distance = 20; // Distance

  // // Get the camera's world direction (a normalized vector)
  // const cameraDirection = new THREE.Vector3();
  // component.camera.getWorldDirection(cameraDirection);

  // // Calculate the lookAt position based on the camera's position and direction
  // const lookAtPosition = new THREE.Vector3();
  // lookAtPosition.copy(component.camera.position).add(cameraDirection.multiplyScalar(distance));

  composer.render();
}

type MovementCameraType = (
  camera: THREE.PerspectiveCamera,
  controls: OrbitControls,
  cameraSteps: ReturnType<typeof cameraInfo>,
  ready: Promise<void>
) => (step: number) => void
type Heading = {
  yaw: number,
  pitch: number
}

const JOURNEY_FOV = 50

const toVector = ({ x, y, z }: Point3D) => new THREE.Vector3(x, y, z)

const headingOf = (direction: THREE.Vector3): Heading => ({
  yaw: Math.atan2(direction.x, direction.z),
  pitch: Math.asin(THREE.MathUtils.clamp(direction.y, -1, 1))
})

const directionOf = ({ yaw, pitch }: Heading) => new THREE.Vector3(
  Math.sin(yaw) * Math.cos(pitch),
  Math.sin(pitch),
  Math.cos(yaw) * Math.cos(pitch)
)

const lerpAngle = (from: number, to: number, t: number) => {
  const delta = THREE.MathUtils.euclideanModulo(to - from + Math.PI, Math.PI * 2) - Math.PI
  return from + delta * t
}

const lerpHeading = (from: Heading, to: Heading, t: number): Heading => ({
  yaw: lerpAngle(from.yaw, to.yaw, t),
  pitch: THREE.MathUtils.lerp(from.pitch, to.pitch, t)
})

const ZOOM = 0.85
const GLIDE_ZOOM = 0.6
const HOVER = new THREE.Vector3(25, 40, 0)

const flightPath = (from: THREE.Vector3, to: THREE.Vector3, through: THREE.Vector3[]) => {
  if (through.length) {
    return new THREE.CatmullRomCurve3([from, ...through, to], false, 'centripetal')
  }
  const apex = from.clone().lerp(to, 0.5).add(new THREE.Vector3(0, from.distanceTo(to) * 0.3, 0))
  return new THREE.QuadraticBezierCurve3(from, apex, to)
}

type Dive = {
  from: THREE.Vector3
  fromTarget: THREE.Vector3
  to: THREE.Vector3
  target: THREE.Vector3
  through: THREE.Vector3[]
  fromScale: number
  toScale: number
}

const divePath = ({ from, fromTarget, to, target, through, fromScale, toScale }: Dive) => {
  const inward = toScale > fromScale
  const hover = through.length ? [through[inward ? 0 : through.length - 1].clone().add(HOVER)] : []
  const anchors = inward ? [...hover, ...through, to] : [fromWorld(from, fromScale), ...through, ...hover]
  const path = anchors.length > 1 ? new THREE.CatmullRomCurve3(anchors, false, 'centripetal') : undefined
  const zoom = path ? GLIDE_ZOOM : ZOOM
  const anchorAt = (progress: number) => {
    const along = inward ? (progress - zoom) / (1 - zoom) : progress / (1 - zoom)
    return path ? path.getPoint(THREE.MathUtils.clamp(along, 0, 1)) : anchors[0]
  }
  const focus = inward ? target : fromWorld(fromTarget, fromScale)
  const startOffset = from.clone().sub(inWorld(anchorAt(0), fromScale))
  const endOffset = to.clone().sub(inWorld(anchorAt(1), toScale))
  const startLook = fromTarget.clone().sub(inWorld(focus, fromScale))
  const endLook = target.clone().sub(inWorld(focus, toScale))

  const place = (progress: number, scale: number, position: THREE.Vector3, look: THREE.Vector3) => {
    const away = inward ? progress ** 3 : 1 - (1 - progress) ** 2
    position.copy(inWorld(anchorAt(progress), scale))
      .addScaledVector(startOffset, (1 - progress) ** 3)
      .addScaledVector(endOffset, away)
    look.copy(inWorld(focus, scale))
      .addScaledVector(startLook, (1 - progress) ** 3)
      .addScaledVector(endLook, progress ** 3)
  }

  return { place, zoom }
}

const descentAt = (from: number, to: number, progress: number, zoom = ZOOM) => {
  const t = to > from ? Math.min(1, progress / zoom) : Math.max(0, (progress - 1 + zoom) / zoom)
  return THREE.MathUtils.lerp(from, to, t)
}

const flightDuration = (path: THREE.Curve<THREE.Vector3>) => THREE.MathUtils.clamp(path.getLength() / 140, 1.8, 3.6)

const waypoints = (step: Option<CameraStep>) => isNone(step) ? [] : (step.value.through ?? []).map(toVector)

const movementCamera: MovementCameraType = (camera, controls, cameraSteps, ready) => {
  let flight: gsap.core.Tween | undefined
  let current = 0
  let wanted = 0
  const looking = controls.target.clone()

  const fly = (step: number) => {
    if (isNone(cameraSteps)) {
      return
    }
    const stepInfo = cameraSteps.value.getStep(step)
    if (isNone(stepInfo)) {
      return
    }

    const destination = toVector(stepInfo.value.position)
    const target = toVector(stepInfo.value.lookAt)
    const fromDescent = descent.value
    const toDescent = step === 0 ? 0 : 1
    const through = [...waypoints(cameraSteps.value.getStep(current)).reverse(), ...waypoints(stepInfo)]
    const from = camera.position.clone()
    const path = flightPath(from, destination, through)
    const dive = fromDescent !== toDescent && divePath({
      from,
      fromTarget: flight?.isActive() ? looking.clone() : controls.target.clone(),
      to: destination,
      target,
      through,
      fromScale: scaleAt(fromDescent),
      toScale: scaleAt(toDescent)
    })
    current = step
    const fromHeading = headingOf(camera.getWorldDirection(new THREE.Vector3()))
    const toHeading = headingOf(target.clone().sub(destination).normalize())
    const fromFov = camera.fov
    const toFov = stepInfo.value.fov ?? JOURNEY_FOV
    const progress = { value: 0 }
    const lookPoint = new THREE.Vector3()
    const reach = destination.distanceTo(target)

    flight?.kill()
    controls.enabled = false

    flight = gsap.to(progress, {
      value: 1,
      duration: dive ? THREE.MathUtils.clamp(from.distanceTo(destination) / 140, 1.8, 3.6) : flightDuration(path),
      ease: 'power2.inOut',
      onUpdate: () => {
        descent.value = descentAt(fromDescent, toDescent, progress.value, dive ? dive.zoom : ZOOM)
        if (dive) {
          dive.place(progress.value, scaleAt(descent.value), camera.position, lookPoint)
        } else {
          path.getPoint(progress.value, camera.position)
          lookPoint.copy(camera.position).addScaledVector(directionOf(lerpHeading(fromHeading, toHeading, progress.value)), reach)
        }
        camera.lookAt(lookPoint)
        looking.copy(lookPoint)
        camera.fov = THREE.MathUtils.lerp(fromFov, toFov, progress.value)
        camera.updateProjectionMatrix()
      },
      onComplete: () => {
        controls.target.copy(target)
        controls.enabled = true
        controls.update()
      }
    })
  }

  return (step: number) => {
    wanted = step
    ready.then(() => {
      if (step === wanted) {
        fly(step)
      }
    })
  }
}

export { initializeCamera, animateCamera }
