import * as THREE from 'three';
import Stats from 'three/addons/libs/stats.module.js';
// import { GUI } from 'three/addons/libs/lil-gui.module.min.js';
import { Ref } from 'vue';
import { initializeGlobe, animateGlobe } from './components/Globe';
import { initializeCity, animateCity, bakeCity } from './components/City';
import { initializeHome, animateHome } from './components/Home';
import { initializeNight, animateNight } from './components/Night';
import { createComposer, warmUp } from './components/PostProcessing';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { initializeCamera, animateCamera } from './components/Camera';
import { initializeDevices } from './components/Devices';
import { initializeOffice } from './components/Office';
import { initializeStudio } from './components/Studio';
import { initializeIsland, animateIsland } from './components/Island';
import { useJourneyStore  } from '@/stores/journey';
import router from '@/router';

const DOWNLOAD = 0.8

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

	const renderer = new THREE.WebGLRenderer({ antialias: false });
	renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
	if(getSize) {
		setTimeout(onWindowResize, 100)
	}

	window.addEventListener("resize", onWindowResize, false);
	router.afterEach(() => setTimeout(onWindowResize))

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
		() => initializeNight(scene, renderer, world),
		(night, time) => animateNight(night, time)
	)

	let camera: THREE.PerspectiveCamera;
	let composer: EffectComposer;
	let markReady: () => void = () => {};
	const ready = new Promise<void>(resolve => markReady = resolve);
	const cameraComponent = registerComponent(
		() => {
			const initialized = initializeCamera(scene, renderer, panelGUI, journeyStore, ready)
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
		(globe, time) => {
			animateGlobe(globe, time)
			if (journeyStore.inCity !== world.visible) {
				journeyStore.setInCity(world.visible)
			}
		}
	)

	const devices = initializeDevices(world, journeyStore);

	const loading = (from: number, to: number) => (loaded: number) => journeyStore.setLoaded(from + (to - from) * loaded)
	const loaded = (value: number) => () => journeyStore.setLoaded(value)

	const componentCity = registerComponent(
		() => initializeCity(world, loading(0, DOWNLOAD))
			.then(city => Promise.all([
				initializeOffice(city, camera, renderer.domElement, journeyStore),
				initializeStudio(city)
			]).then(loaded(0.86)).then(() => bakeCity(city, renderer)))
			.then(loaded(0.92))
			.then(() => devices)
			.then(() => warmUp(composer, scene, camera, world))
			.catch(error => console.error(error))
			.finally(() => {
				markReady()
				journeyStore.setLoaded(1)
			}),
		(_, time) => animateCity(time)
	)

	const componentIsland = registerComponent(
		() => initializeIsland(world),
		(island, time) => animateIsland(island, time)
	)

	const componentHome = registerComponent(
		() => initializeHome(world),
		home => animateHome(home)
	)

	const stats = import.meta.env.DEV ? new Stats() : undefined;
	if (stats) {
		stats.dom.style.cssText = 'position:fixed;left:8px;bottom:8px;z-index:9999';
		document.body.appendChild(stats.dom);
	}

	let drawn = false

	function animate(time: number) {
		stats?.update()
		componentGlobe(time)
		componentNight(time)
		componentIsland(time)
		componentHome(time)
		componentCity(time)
		cameraComponent(time)

		if (!drawn) {
			drawn = true
			requestAnimationFrame(() => document.documentElement.classList.add('ready'))
		}
	}
	renderer.setAnimationLoop( animate );
}