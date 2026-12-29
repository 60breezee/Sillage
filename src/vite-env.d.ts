/// <reference types="vite/client" />

interface SillageDebug {
  getInfo: () => {
    triangles: number
    calls: number
    geometries: number
    textures: number
    dpr: number
  }
  getHud: () => {
    screen: string
    remaining: number
    scoreBleu: number
    scoreRouge: number
    ended: boolean
    playerAlive?: boolean
    playerHeading?: number
  }
}

interface Window {
  __SILLAGE_READY__?: boolean
  __SILLAGE_PENDING__?: number
  __SILLAGE__?: SillageDebug
  __SILLAGE_RACE__?: {
    x: number
    z: number
    heading: number
    speed: number
    progress: number
    lap: number
    nitro?: number
    nitroTier?: number
  }
}
