export type QualityId = 'auto' | 'basse' | 'moyenne' | 'haute'
export type ResolvedQuality = Exclude<QualityId, 'auto'>

export interface QualityProfile {
  id: ResolvedQuality
  dpr: number
  shadows: boolean
  shadowMap: number
  terrainSeg: number
  post: 'none' | 'leger'
  scatterScale: number
  particles: number
  antialias: boolean
  normalMaps: boolean
}

const PROFILES: Record<ResolvedQuality, QualityProfile> = {
  basse: {
    id: 'basse',
    dpr: 1,
    shadows: false,
    shadowMap: 512,
    terrainSeg: 96,
    post: 'none',
    scatterScale: 0.45,
    particles: 24,
    antialias: false,
    normalMaps: false,
  },
  moyenne: {
    id: 'moyenne',
    dpr: 1,
    shadows: true,
    shadowMap: 512,
    terrainSeg: 156,
    post: 'leger',
    scatterScale: 0.7,
    particles: 40,
    antialias: false,
    normalMaps: true,
  },
  haute: {
    id: 'haute',
    dpr: 1.25,
    shadows: true,
    shadowMap: 1024,
    terrainSeg: 180,
    post: 'leger',
    scatterScale: 1,
    particles: 56,
    antialias: true,
    normalMaps: true,
  },
}

const STORAGE_KEY = 'sillage-quality'

export function readQualityPreference(): QualityId {
  if (typeof window === 'undefined') return 'auto'
  const raw = window.localStorage.getItem(STORAGE_KEY)
  if (raw === 'basse' || raw === 'moyenne' || raw === 'haute' || raw === 'auto') return raw
  return 'auto'
}

export function writeQualityPreference(id: QualityId): void {
  window.localStorage.setItem(STORAGE_KEY, id)
}

function rendererName(): string {
  try {
    const canvas = document.createElement('canvas')
    const gl = canvas.getContext('webgl')
    if (!gl) return ''
    const info = gl.getExtension('WEBGL_debug_renderer_info')
    if (!info) return ''
    return String(gl.getParameter(info.UNMASKED_RENDERER_WEBGL) || '')
  } catch {
    return ''
  }
}

export function detectQuality(): ResolvedQuality {
  if (typeof window === 'undefined') return 'moyenne'
  const coarse = window.matchMedia('(pointer: coarse)').matches
  const narrow = window.innerWidth < 900
  const cores = navigator.hardwareConcurrency || 4
  const memory = (navigator as Navigator & { deviceMemory?: number }).deviceMemory ?? 4
  const renderer = rendererName()
  const weakGpu = /swiftshader|llvmpipe|intel.*(hd graphics|uhd graphics 6|iris graphics 6100)/i.test(renderer)
  if (coarse || narrow || cores <= 4 || memory <= 4 || weakGpu) return 'basse'
  return 'moyenne'
}

export function resolveQuality(preference: QualityId): QualityProfile {
  const id = preference === 'auto' ? detectQuality() : preference
  return PROFILES[id]
}

export const QUALITY_CHOICES: Array<{ id: QualityId; label: string }> = [
  { id: 'auto', label: 'Auto' },
  { id: 'basse', label: 'Basse' },
  { id: 'moyenne', label: 'Moyenne' },
  { id: 'haute', label: 'Haute' },
]
