import * as THREE from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import type { Team } from '../game'

export type BikeSilhouette = 'sport' | 'roadster' | 'prototype'

export const BIKE_SILHOUETTES: BikeSilhouette[] = ['sport', 'roadster', 'prototype']

export const BIKE_GLB_PATHS: Record<BikeSilhouette, string> = {
  sport: '/models/bikes/sport.glb',
  roadster: '/models/bikes/roadster.glb',
  prototype: '/models/bikes/prototype.glb',
}

export const TEAM_TINT: Record<Team, string> = {
  bleu: '#146CFF',
  rouge: '#FF3B1F',
}

const loader = new GLTFLoader()
const cache = new Map<BikeSilhouette, Promise<THREE.Group | null>>()

function tintMaterial(material: THREE.Material, team: Team): THREE.Material {
  const next = material.clone()
  const name = material.name.toLowerCase()
  const tint = new THREE.Color(TEAM_TINT[team])
  if (next instanceof THREE.MeshStandardMaterial || next instanceof THREE.MeshPhysicalMaterial) {
    if (name.includes('accent') || name.includes('team') || name.includes('paint') || name.includes('stripe')) {
      next.color.copy(tint)
    } else if (!name.includes('wheel') && !name.includes('tire') && !name.includes('rubber')) {
      next.color.lerp(tint, 0.18)
    }
  }
  return next
}

export function applyTeamTint(root: THREE.Object3D, team: Team): void {
  root.traverse((child) => {
    if (!(child instanceof THREE.Mesh)) return
    child.castShadow = true
    child.receiveShadow = true
    if (Array.isArray(child.material)) {
      child.material = child.material.map((material) => tintMaterial(material, team))
    } else if (child.material) {
      child.material = tintMaterial(child.material, team)
    }
  })
}

async function fetchSilhouette(kind: BikeSilhouette): Promise<THREE.Group | null> {
  try {
    const response = await fetch(BIKE_GLB_PATHS[kind], { method: 'HEAD' })
    if (!response.ok) return null
    const gltf = await loader.loadAsync(BIKE_GLB_PATHS[kind])
    const root = gltf.scene
    root.name = kind
    return root
  } catch {
    return null
  }
}

export function loadBikeSilhouette(kind: BikeSilhouette): Promise<THREE.Group | null> {
  const existing = cache.get(kind)
  if (existing) return existing
  const pending = fetchSilhouette(kind)
  cache.set(kind, pending)
  return pending
}

export function cloneBikeForTeam(source: THREE.Group, team: Team): THREE.Group {
  const clone = source.clone(true)
  applyTeamTint(clone, team)
  return clone
}
