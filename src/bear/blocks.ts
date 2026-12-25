// Square blocks with a coarse pixel surface. Every pixel in the scene is the same size.

import {
  BoxGeometry,
  DataTexture,
  Mesh,
  MeshLambertMaterial,
  NearestFilter,
  RepeatWrapping,
  SRGBColorSpace,
  type Material,
} from 'three'

/** The side of one pixel. Shapes look best when their sizes are whole numbers of these. */
export const PIXEL = 0.1
/** Half of that, for the face and ears, where small round shapes need finer steps. */
export const FINE = PIXEL / 2

const SHEET = 32

/** A steady "random" number from 0 to 1, so he looks the same on every visit. */
export function speckle(x: number, y: number): number {
  const value = Math.sin(x * 12.9898 + y * 78.233) * 43758.5453
  return value - Math.floor(value)
}

/** A sheet of slightly different greys, which the block's own colour is multiplied by. */
function sheet(shade: (x: number, y: number) => number): DataTexture {
  const data = new Uint8Array(SHEET * SHEET * 4)
  for (let y = 0; y < SHEET; y++) {
    for (let x = 0; x < SHEET; x++) {
      const grey = Math.round(shade(x, y) * 255)
      data.set([grey, grey, grey, 255], (y * SHEET + x) * 4)
    }
  }
  const texture = new DataTexture(data, SHEET, SHEET)
  texture.colorSpace = SRGBColorSpace
  texture.magFilter = NearestFilter
  texture.wrapS = RepeatWrapping
  texture.wrapT = RepeatWrapping
  texture.needsUpdate = true
  return texture
}

export type Surface = 'fur' | 'wood' | 'plain'

const surfaces: Record<Surface, (x: number, y: number) => number> = {
  // A few steps of shade rather than a smooth range, like a small hand-made palette.
  fur: (x, y) => [0.935, 0.96, 0.98, 1][Math.floor(speckle(x, y) * 4)]!,
  // Long streaks along the grain.
  wood: (x, y) => 0.93 + Math.floor(speckle(Math.floor(x / 5 + speckle(0, y) * 5), y) * 4) * 0.023,
  plain: (x, y) => 0.975 + Math.floor(speckle(x, y) * 2) * 0.025,
}

export function paint(color: string, surface: Surface): MeshLambertMaterial {
  return new MeshLambertMaterial({ color, map: sheet(surfaces[surface]) })
}

let made = 0

export function block(
  material: Material,
  [width, height, depth]: [number, number, number],
  [x, y, z]: [number, number, number],
): Mesh {
  const geometry = new BoxGeometry(width, height, depth)
  const uv = geometry.getAttribute('uv')
  // Six sides of four corners each, in the order right, left, top, bottom, front, back.
  const sides = [
    [depth, height],
    [depth, height],
    [width, depth],
    [width, depth],
    [width, height],
    [width, height],
  ] as const
  made++
  sides.forEach(([across, up], side) => {
    // Start somewhere different on the sheet each time, so no two sides match.
    const startX = Math.floor(speckle(made, side) * SHEET)
    const startY = Math.floor(speckle(side, made) * SHEET)
    for (let corner = side * 4; corner < side * 4 + 4; corner++) {
      uv.setXY(
        corner,
        (startX + (uv.getX(corner) * across) / PIXEL) / SHEET,
        (startY + (uv.getY(corner) * up) / PIXEL) / SHEET,
      )
    }
  })
  const mesh = new Mesh(geometry, material)
  mesh.position.set(x, y, z)
  mesh.castShadow = true
  mesh.receiveShadow = true
  return mesh
}
