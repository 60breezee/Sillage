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
  }
}

interface Window {
  __SILLAGE__?: SillageDebug
}
