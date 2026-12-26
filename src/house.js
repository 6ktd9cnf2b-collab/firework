import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

// Six bays per floor, one draw call per independently movable section.
// Both maps share an atlas. Only the windows, lamps and lettering emit light.
const bay = 16 / 6, floorHeight = 3, depth = 7;
const brick = 18, steel = 19, stone = 20, lamp = 21, sign = 22, vent = 24;
const tile = 256;

function warehouseMaterial() {
  const layers = Array.from({ length: 2 }, () => {
    const canvas = document.createElement('canvas');
    canvas.width = 8 * tile;
    canvas.height = 4 * tile;
    return canvas.getContext('2d');
  });
  const [wall, light] = layers;
  let seed = 103;
  const rand = () => (seed = Math.imul(seed, 16807) >>> 0) / 4294967296;
  function paint(c, color, x, y, w, h) {
    c.fillStyle = color;
    c.fillRect(x, y, w, h);
  }
  for (let n = 0; n <= vent; n++) {
    for (const ctx of layers) {
      ctx.setTransform(1, 0, 0, 1, (n % 8) * tile, Math.floor(n / 8) * tile);
      paint(ctx, 'black', 0, 0, tile, tile);
    }
    if (n >= steel) {
      paint(wall, n === stone ? '#867a72' : '#373841', 0, 0, tile, tile);
      if (n === lamp) paint(light, '#ffdc85', 0, 0, tile, tile);
      if (n === vent) {
        for (let y = 12; y < 246; y += 14) paint(wall, '#171822', 10, y, 236, 9);
      }
      if (n === sign || n === sign + 1) {
        light.font = 'bold 142px Arial, sans-serif';
        light.textAlign = 'center';
        light.fillStyle = '#ffcb75';
        light.shadowColor = '#ff6b1a';
        light.shadowBlur = 30;
        light.fillText(n === sign ? 'PIER' : '07', 128, 180, 218);
      }
      continue;
    }

    paint(wall, '#73594e', 0, 0, tile, tile);
    for (let y = 0; y < tile; y += 8) {
      for (let x = -(y % 16); x < tile; x += 22) {
        paint(wall, `hsl(${11 + rand() * 8}, 49%, ${22 + rand() * 15}%)`, x, y, 21, 7);
      }
    }
    const shade = wall.createLinearGradient(0, 0, 0, tile);
    shade.addColorStop(0, '#0f0d17b0');
    shade.addColorStop(.32, '#100f1900');
    shade.addColorStop(1, '#16102060');
    paint(wall, shade, 0, 0, tile, tile);
    if (n === brick) continue;

    if (n === 2 || n === 3) {
      // Recessed roll-up doors under a lit metal canopy.
      paint(wall, '#151621', 15, 35, 226, 221);
      for (let y = 43; y < tile; y += 9) paint(wall, '#514f52', 23, y, 210, 7);
      for (let x = 33; x < 220; x += 51) paint(light, '#a77647', x, 96, 38, 17);
    } else {
      paint(wall, '#17131a', 31, 35, 194, 179);
      paint(wall, '#4a4240', 37, 40, 182, 170);
      const lit = rand() > .29;
      for (let y = 0; y < 3; y++) {
        for (let x = 0; x < 4; x++) {
          const left = 43 + 43 * x, top = 46 + 53 * y;
          paint(wall, '#1b2337', left, top, 40, 49);
          const bright = lit && rand() > .12;
          const tint = bright ? `hsl(${30 + rand() * 11}, 98%, ${48 + rand() * 30}%)` : '#243654';
          const pane = light.createLinearGradient(0, top, 0, top + 49);
          pane.addColorStop(0, tint);
          pane.addColorStop(1, bright ? '#ae5025' : '#101727');
          paint(light, pane, left, top, 40, 49);
        }
      }
      if (n >= 6) continue;
    }
    const halo = light.createRadialGradient(128, 28, 1, 128, 28, 170);
    halo.addColorStop(0, '#ffbc68');
    halo.addColorStop(.4, '#a5461750');
    halo.addColorStop(1, '#ff9a6600');
    paint(light, halo, 0, 0, tile, tile);
  }
  const [map, emissiveMap] = layers.map(ctx => {
    const tex = new THREE.CanvasTexture(ctx.canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = 4;
    return tex;
  });
  return new THREE.MeshLambertMaterial({ map, emissiveMap, emissive: 0xffffff });
}

function section(row, col) {
  const parts = [];
  function box(x, y, z, width, height, length, surface, front = surface, side = surface) {
    const geo = new THREE.BoxGeometry(width, height, length);
    const uv = geo.attributes.uv;
    for (let i = 0; i < uv.count; i++) {
      // BoxGeometry face order is +x, -x, +y, -y, +z, -z.
      const id = i < 8 ? side : i >= 16 ? front : surface;
      uv.setXY(i, (id % 8 + .01 + .98 * uv.getX(i)) / 8,
        1 - (Math.floor(id / 8) + .99 - .98 * uv.getY(i)) / 4);
    }
    parts.push(geo.translate(x, y, z));
  }
  const z = depth / 2, id = row * 6 + col;
  box(0, 0, 0, bay, floorHeight, depth, steel, id, brick);
  for (const side of [-1, 1]) {
    box(side * (bay / 2 - .07), 0, z + .04, .14, 3, .11, brick);
    if (row === 0) box(side * (bay / 2 - .07), -1.25, z + .06, .14, .5, .15, stone);
  }
  box(0, 1.42, 0, bay, .16, depth + .25, stone);
  if (id !== 2 && id !== 3) box(0, -1.04, z + .06, 2.09, .11, .13, stone);
  if (row === 0) {
    box(0, 1.23, z + .09, .59, .08, .11, lamp);
    if (col === 2 || col === 3) box(0, 1.31, z + .32, bay, .08, .64, steel);
  }
  if (row === 2) {
    box(0, 1.54, 0, bay, .12, depth + .32, steel);
    if (col === 2 || col === 3) {
      box(0, 2.04, z - .12, bay, .89, .14, steel, sign + col - 2);
    } else if (col === 1 || col === 5) {
      box(0, 1.96, -1.6, 1.95, .75, 1.6, stone, vent);
      box(0, 2.37, -1.6, 2.06, .1, 1.68, steel);
    }
  }
  return mergeGeometries(parts);
}

export function createHouse(scene, cx = 7, cz = -3) {
  const pieces = [], material = warehouseMaterial();
  for (let row = 0; row < 3; row++) {
    for (let col = 0; col < 6; col++) {
      const piece = new THREE.Group();
      piece.position.set(cx + (col - 2.5) * bay, (row + .5) * floorHeight, cz);
      piece.userData = { row, col, half: new THREE.Vector3(bay, floorHeight, depth).multiplyScalar(.5) };
      piece.add(new THREE.Mesh(section(row, col), material));
      scene.add(piece);
      pieces.push(piece);
    }
  }
  return { pieces };
}
