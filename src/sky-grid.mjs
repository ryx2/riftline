import { maps, MAYDAY, REDOUBT } from './maps.mjs'
// Shared between the offline sky bake and the runtime texture unpacker.
// One cell spans 20 cm. WebP holds 8 rows of 5 horizontal slices.
// The final slice holds direct sunlight at weapon height.
export const width = 240,
  depth = 192,
  layers = 40,
  columns = 5,
  cell = 0.2
export function atlasPixel(x, z, y) {
  return (Math.floor(y / columns) * depth + z) * width * columns + (y % columns) * width + x
}

// Both the offline projection and the live shadow camera use these directions.
export function sunPosition(index) {
  if (index === MAYDAY) return [-25, 17, 23]
  if (index === REDOUBT) return [-28, 26, 20]
  switch (maps[index].region) {
    case 0:
      return [[28, -23, 18, 26, -22, 16][index], 24, index === 0 ? -17 : 16]
    case 1:
      return [[26, -29, 21, 17, -17][index - 6], 23, 15]
    case 2:
      return [28, 28, 14]
    case 3:
      return [[26, 16, -21, 29, -25][index - 16], 24, 13]
    case 4:
      // Rake daylight through the loading door and across the mail racks.
      return index === 22 ? [18, 17, 28] : [28, 19, 3]
  }
}
