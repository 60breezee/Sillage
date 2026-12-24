export interface HouseInstance {
  x: number
  z: number
  rot: number
  color: string
  scale: number
}

const PALETTE = ['#d7a3ad', '#7eaea6', '#d2b07a', '#7f93b5', '#c9a0b8', '#8fb7a4']

export function buildHouses(): HouseInstance[] {
  const houses: HouseInstance[] = []
  const pushRow = (count: number, originX: number, originZ: number, dx: number, dz: number, rot: number) => {
    for (let i = 0; i < count; i += 1) {
      houses.push({
        x: originX + dx * i,
        z: originZ + dz * i,
        rot,
        color: PALETTE[houses.length % PALETTE.length],
        scale: 0.92 + ((i * 17) % 5) * 0.03,
      })
    }
  }
  pushRow(8, -38, -44.5, 11, 0, 0)
  pushRow(8, -38, 44.5, 11, 0, Math.PI)
  pushRow(5, -56.5, -22, 0, 11, Math.PI / 2)
  pushRow(5, 56.5, -22, 0, 11, -Math.PI / 2)
  return houses
}
