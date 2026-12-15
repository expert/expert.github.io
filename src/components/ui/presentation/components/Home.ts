import * as THREE from 'three'
import CameraData from '../data/camera.json'
import { descent } from './Globe'

const SIGN = new THREE.Vector3(175, 0, -124)
const SIGN_SIZE = new THREE.Vector2(12, 3.75)
const POLE_HEIGHT = 5
const PORCH = new THREE.Vector3(170, 7, -100)
const VIEW = CameraData[1].position
const SHOWN_FROM = 0.7

const signTexture = () => {
  const canvas = document.createElement('canvas')
  canvas.width = 640
  canvas.height = 200
  const context = canvas.getContext('2d')!
  context.fillStyle = '#0b1022'
  context.strokeStyle = 'rgba(255, 255, 255, 0.35)'
  context.lineWidth = 3
  context.beginPath()
  context.roundRect(3, 3, 634, 194, 28)
  context.fill()
  context.stroke()
  context.textAlign = 'center'
  context.fillStyle = '#ffffff'
  context.font = '700 62px Inter, system-ui, sans-serif'
  context.fillText('Alexei Cernobai', 320, 100)
  context.fillStyle = '#9fb3c8'
  context.font = '500 34px Inter, system-ui, sans-serif'
  context.fillText('home · Chișinău', 320, 156)
  const texture = new THREE.CanvasTexture(canvas)
  texture.colorSpace = THREE.SRGBColorSpace
  texture.anisotropy = 8
  return texture
}

const Sign = () => {
  const sign = new THREE.Group()
  sign.position.copy(SIGN)
  sign.rotation.y = Math.atan2(VIEW.x - SIGN.x, VIEW.z - SIGN.z)

  const board = new THREE.Mesh(
    new THREE.PlaneGeometry(SIGN_SIZE.x, SIGN_SIZE.y),
    new THREE.MeshBasicMaterial({ map: signTexture(), color: 0xdddddd, transparent: true })
  )
  board.position.y = POLE_HEIGHT + SIGN_SIZE.y / 2

  const pole = new THREE.Mesh(
    new THREE.CylinderGeometry(0.12, 0.12, POLE_HEIGHT, 8),
    new THREE.MeshStandardMaterial({ color: 0x2a3042, roughness: 0.6 })
  )
  pole.position.y = POLE_HEIGHT / 2

  sign.add(board, pole)
  return sign
}

const Porch = () => {
  const light = new THREE.PointLight(0xffb36b, 260, 34)
  light.position.copy(PORCH)
  return light
}

export const initializeHome = (world: THREE.Object3D) => {
  const sign = Sign()
  world.add(sign, Porch())
  return { sign }
}

export const animateHome = ({ sign }: ReturnType<typeof initializeHome>) => {
  sign.visible = descent.value > SHOWN_FROM
}
