import * as THREE from 'three';
// import Stats from 'three/addons/libs/stats.module.js';
// import { GUI } from 'three/addons/libs/lil-gui.module.min.js';
import { Ref } from 'vue';
import { initializeGlobe, animateGlobe } from './components/Globe';
import { initializeCity, animateCity } from './components/City';
import { initializeHome, animateHome } from './components/Home';
import { initializeNight, animateNight } from './components/Night';
import { createComposer } from './components/PostProcessing';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { initializeCamera, animateCamera } from './components/Camera';
import { animateNotebook, initializeNotebook } from './components/Notebook';
import { initializeSmartphone, animateSmartphone } from './components/Smartphone';
import { useJourneyStore  } from '@/stores/journey';
import router from '@/router';

const registerComponent = <T>(init: () => T, animate: (component: T, time: number) => void) => {
	const component = init();
	return (time: number) => {
			animate(component, time);
	};
};

const windowSize = () => {
	const htmlTag = document.querySelector('html')
	return htmlTag ? {
		width: () => htmlTag.clientWidth,
		height: () => htmlTag.clientHeight
	} 
	: undefined
}

export const initialize = (elRef: Ref, store: typeof useJourneyStore) => {
	const scene = new THREE.Scene();
	const world = new THREE.Group();
	scene.add(world);
	const journeyStore = store()
	const getSize = windowSize()

	const renderer = new THREE.WebGLRenderer({ antialias: true });
	renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
	if(getSize) {
		setTimeout(onWindowResize, 100)
	}

	window.addEventListener("resize", onWindowResize, false);
	window.addEventListener("hashchange", onWindowResize, false)

	function onWindowResize() {
		if(!getSize) {
			return
		}
		camera.aspect = getSize.width() / getSize.height();
		camera.updateProjectionMatrix();

		renderer.setSize(getSize.width(), getSize.height());
		composer.setPixelRatio(renderer.getPixelRatio());
		composer.setSize(getSize.width(), getSize.height());
	}

	elRef.value.appendChild( renderer.domElement );


	// const panelGUI = new GUI( { width: 310 } );
	const panelGUI = undefined;

	const componentNight = registerComponent(
		() => initializeNight(scene),
		(night, time) => animateNight(night, time)
	)

	let camera: THREE.PerspectiveCamera;
	let composer: EffectComposer;
	const cameraComponent = registerComponent(
		() => {
			const initialized = initializeCamera(scene, renderer, panelGUI, journeyStore)
			camera = initialized.camera
			composer = createComposer(renderer, scene, camera)
			return initialized
		},
		(component, time) => {
			animateCamera({ component, composer }, time)
		}
	)
	
	const componentGlobe = registerComponent(
		() => initializeGlobe(scene, world),
		(globe, time) => animateGlobe(globe, time)
	)

	const componentCity = registerComponent(
		() => initializeCity(world),
		(city, time) => {
			animateCity(time)
		}
	)

	const componentHome = registerComponent(
		() => initializeHome(world),
		(home, time) => animateHome(home, time)
	)

	const componentNotebook = registerComponent(
		() => initializeNotebook(world, journeyStore),
		(notebook, time) => {
			animateNotebook(notebook, time, camera)
		}
	)

	const componentSmartphone = registerComponent(
		() => initializeSmartphone(world, journeyStore),
		(smartphone, time) => {
			animateSmartphone(smartphone, time, camera)
		}
	)

	function animate(time: number) {
		componentNight(time)
		cameraComponent(time)
		componentGlobe(time)
		componentHome(time)
		// componentCity(time)

	}
	renderer.setAnimationLoop( animate );
}