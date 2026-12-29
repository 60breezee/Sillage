import * as THREE from 'three'
import { DRACOLoader } from 'three/addons/loaders/DRACOLoader.js'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js'
import type { GLTF } from 'three/addons/loaders/GLTFLoader.js'

const draco = new DRACOLoader()
draco.setDecoderPath('/draco/')
const gltfLoader = new GLTFLoader()
gltfLoader.setDRACOLoader(draco)
gltfLoader.setMeshoptDecoder(MeshoptDecoder)

const gltfCache = new Map<string, Promise<GLTF>>()
const textureCache = new Map<string, THREE.Texture>()

export function loadGltf(url: string): Promise<GLTF> {
  const hit = gltfCache.get(url)
  if (hit) return hit
  const pending = gltfLoader.loadAsync(url)
  gltfCache.set(url, pending)
  return pending
}

export function loadTexture(url: string, repeat: number, srgb: boolean): THREE.Texture {
  const key = `${url}|${repeat}|${srgb ? 1 : 0}`
  const hit = textureCache.get(key)
  if (hit) return hit
  const texture = new THREE.TextureLoader().load(url)
  texture.wrapS = THREE.RepeatWrapping
  texture.wrapT = THREE.RepeatWrapping
  texture.repeat.set(repeat, repeat)
  texture.anisotropy = 2
  if (srgb) texture.colorSpace = THREE.SRGBColorSpace
  textureCache.set(key, texture)
  return texture
}
