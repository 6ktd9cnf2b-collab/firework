import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

// Six bays per floor, one draw call per independently movable section.
// All surfaces use the same UV layout. The long side wall spans three tiles.
const bay = 16 / 6, floorHeight = 3, depth = 7;
const brick = 18, steel = 19, stone = 20, lamp = 21, sign = 22, vent = 24;
const caution = 25, sideWall = 26;
const tile = 256;

function paint(ctx, color, x, y, w, h) {
  ctx.fillStyle = color;
  ctx.fillRect(x, y, w, h);
}

function warehouseMaterial() {
  const layers = Array.from({ length: 3 }, () => {
    const canvas = document.createElement('canvas');
    canvas.width = 8 * tile;
    canvas.height = 4 * tile;
    return canvas.getContext('2d');
  });
  const [wall, light, surface] = layers;
  // Three.js samples bump height in R, roughness in G and metalness in B.
  const metal = '#8577bc', glass = '#422900', masonry = '#39e900';
  let seed = 103;
  const rand = () => (seed = Math.imul(seed, 16807) >>> 0) / 4294967296;

  function bricks(width) {
    paint(wall, '#78685e', 0, 0, width, tile);
    paint(surface, masonry, 0, 0, width, tile);
    for (let y = 0; y < tile; y += 8) {
      for (let x = -(y % 16); x < width; x += 22) {
        const value = 24 + rand() * 15;
        paint(wall, `hsl(${10 + rand() * 9}, 43%, ${value}%)`, x, y, 21, 7);
        paint(wall, '#ffdbab29', x, y, 21, 1);
        paint(wall, '#24151265', x, y + 6, 21, 1);
        paint(surface, `rgb(${150 + rand() * 38},${190 + rand() * 32},0)`, x, y, 21, 7);
      }
    }
    const shade = wall.createLinearGradient(0, 0, 0, tile);
    shade.addColorStop(0, '#0f0d17bc');
    shade.addColorStop(.28, '#100f1900');
    shade.addColorStop(.75, '#12122200');
    shade.addColorStop(1, '#16102091');
    paint(wall, shade, 0, 0, width, tile);
    for (let i = 0; i < width / 8; i++) {
      paint(wall, '#2519101c', rand() * width, 16, 1 + rand() * 5, rand() * 100);
    }
  }

  function windowBay(offset, lit) {
    const left = offset + 43;
    paint(wall, '#241d20', left - 12, 35, 194, 179);
    paint(wall, '#514f50', left - 6, 40, 182, 170);
    paint(surface, metal, left - 6, 40, 182, 170);
    paint(wall, '#192338', left, 46, 169, 155);
    paint(surface, glass, left, 46, 169, 155);
    // Each bay is one room behind the glazing. The overhead light, shelf
    // and stacked cartons extend across panes and are occluded by the frame.
    const spot = left + 40 + rand() * 89;
    const glow = light.createRadialGradient(spot, 58, 2, spot, 58, 166);
    glow.addColorStop(0, lit ? '#ffefc0' : '#425378');
    glow.addColorStop(.46, lit ? (rand() > .5 ? '#e5a056' : '#bf8050') : '#263657');
    glow.addColorStop(1, lit ? '#713324' : '#0c1628');
    paint(light, glow, left, 46, 169, 155);
    if (lit) {
      paint(light, '#482d22', spot - 27, 55, 54, 4);
      paint(light, '#fff3ce', spot - 24, 59, 48, 4);
    }
    const sill = 154 + Math.floor(24 * rand());
    for (let x = left; x < left + 153; x += 24) {
      const h = Math.floor(rand() * 40);
      paint(light, '#130f18ad', x, sill - h, 22, h);
      paint(light, '#10101ba6', x, sill + 6, 15, 195 - sill);
    }
    paint(light, '#0d0e18de', left, sill, 169, 5);
    for (let x = 0; x < 4; x++) {
      paint(light, `rgba(25,21,24,${rand() * .28})`, left + x * 43, 46, 40, 155);
      if (x > 0) mullion(left + x * 43 - 3, 46, 3, 155);
    }
    for (const y of [95, 148]) mullion(left, y, 169, 4);

    function mullion(x, y, w, h) {
      paint(wall, '#3c3b42', x, y, w, h);
      paint(surface, metal, x, y, w, h);
      paint(light, 'black', x, y, w, h);
    }
  }

  function loadingDoor(n) {
    paint(wall, '#151621', 15, 35, 226, 221);
    paint(surface, metal, 15, 35, 226, 221);
    for (let y = 43; y < tile; y += 9) {
      paint(wall, '#636473', 23, y, 210, 7);
      paint(wall, '#949599', 23, y, 210, 1);
      paint(surface, '#b36bb0', 23, y, 210, 7);
    }
    for (let x = 33; x < 220; x += 51) {
      paint(wall, '#151622', x - 3, 93, 44, 23);
      paint(surface, glass, x, 96, 38, 17);
      paint(light, '#cf9656', x, 96, 38, 17);
    }
    wall.fillStyle = '#d1ba8c';
    wall.font = 'bold 42px sans-serif';
    wall.fillText(n === 2 ? '01' : '02', 151, 213);
  }

  for (let n = 0; n <= sideWall; n++) {
    const width = n === sideWall ? tile * 3 : tile;
    for (const ctx of layers) {
      ctx.save();
      ctx.translate((n % 8) * tile, Math.floor(n / 8) * tile);
      ctx.beginPath();
      ctx.rect(0, 0, width, tile);
      ctx.clip();
      paint(ctx, 'black', 0, 0, width, tile);
    }
    if (n <= brick || n === sideWall) {
      bricks(width);
      if (n === sideWall) {
        windowBay(64, false);
        windowBay(448, true);
      } else if (n !== brick) {
        if (n === 2 || n === 3) loadingDoor(n);
        else windowBay(0, ![1, 4, 8, 11, 16].includes(n));
        if (n < 6) {
          const halo = light.createRadialGradient(128, 28, 1, 128, 28, 153);
          halo.addColorStop(0, '#ffbc68');
          halo.addColorStop(.4, '#a5461740');
          halo.addColorStop(1, '#ff9a6600');
          light.globalCompositeOperation = 'lighter';
          paint(light, halo, 0, 0, tile, tile);
        }
      }
    } else {
      paint(wall, n === stone ? '#94877d' : '#464754', 0, 0, tile, tile);
      paint(surface, n === stone ? masonry : metal, 0, 0, tile, tile);
      if (n === lamp) paint(light, '#ffe3a3', 0, 0, tile, tile);
      if (n === caution) {
        for (let y = 0; y < tile; y += 72) paint(wall, '#f4ad30', 0, y, tile, 43);
      }
      if (n === vent) {
        for (let y = 12; y < 246; y += 14) {
          paint(wall, '#171822', 10, y, 236, 9);
          paint(surface, '#345995', 10, y, 236, 9);
        }
      }
      if (n === sign || n === sign + 1) {
        light.font = 'bold 155px Arial, sans-serif';
        light.textAlign = 'center';
        light.fillStyle = '#ffcb75';
        light.shadowColor = '#ff6b1a';
        light.shadowBlur = 24;
        light.fillText(n === sign ? 'PIER' : '07', 128, 182, n === sign ? 214 : 122);
      }
    }
    for (const ctx of layers) ctx.restore();
  }

  const [map, emissiveMap, packed] = layers.map(ctx => {
    const tex = new THREE.CanvasTexture(ctx.canvas);
    tex.colorSpace = ctx === surface ? THREE.NoColorSpace : THREE.SRGBColorSpace;
    tex.anisotropy = 4;
    return tex;
  });
  return new THREE.MeshStandardMaterial({
    map, emissiveMap, emissive: 0xffffff,
    roughnessMap: packed, metalnessMap: packed, metalness: 1,
    bumpMap: packed, bumpScale: .32,
  });
}

function section(row, col) {
  const parts = [];
  function box(x, y, z, width, height, length, surface, front = surface, side = surface) {
    const geo = new THREE.BoxGeometry(width, height, length);
    const uv = geo.attributes.uv;
    for (let i = 0; i < uv.count; i++) {
      // BoxGeometry face order is +x, -x, +y, -y, +z, -z.
      const id = i < 8 ? side : i >= 16 ? front : surface;
      const span = id === sideWall ? 3 : id === brick ? Math.min(1, width / bay) : 1;
      uv.setXY(i, (id % 8 + .01 + (span - .02) * uv.getX(i)) / 8,
        1 - (Math.floor(id / 8) + .99 - .98 * uv.getY(i)) / 4);
    }
    parts.push(geo.translate(x, y, z));
  }
  const z = depth / 2, id = row * 6 + col;
  const door = id === 2 || id === 3;
  box(0, 0, 0, bay, floorHeight, depth, steel, id, sideWall);
  for (const side of [-1, 1]) {
    const x = side * (bay / 2 - .07);
    box(x, 0, z + .04, .14, 3, .11, brick);
    if (row === 0) box(x, -1.25, z + .06, .14, .5, .15, stone);
    if (door) {
      // Guide rails and striped loading dock guards.
      box(side * 1.14, -.18, z + .04, .085, 2.64, .1, steel);
      box(side * 1.07, -1.02, z + .28, .13, .96, .14, caution);
      box(side * 1.07, -1.46, z + .28, .21, .08, .22, steel);
    } else {
      box(side * .955, .07, z + .025, .058, 2.1, .055, steel);
    }
  }
  if (col === 0 || col === 4) {
    // Each storey carries its own drainpipe and two retaining brackets.
    const x = col === 0 ? -1.24 : 1.24;
    box(x, 0, z + .16, .081, 3, .08, steel);
    for (const y of [-.94, .94]) box(x, y, z + .13, .13, .044, .17, stone);
  }
  box(0, 1.42, 0, bay, .16, depth + .25, stone);
  if (!door) {
    box(0, -1.04, z + .06, 2.09, .11, .13, stone);
    box(0, 1.1, z + .052, 2.04, .075, .12, brick);
    box(0, .05, z + .026, .035, 2.02, .055, steel);
    if (row === 0) box(0, -1.39, z + .046, 2.39, .22, .1, stone);
  }
  if (row === 0) {
    box(0, 1.23, z + .09, .59, .08, .11, lamp);
    box(0, 1.285, z + .095, .71, .048, .2, steel);
    if (door) {
      box(0, 1.31, z + .32, bay, .08, .64, steel);
      box(0, 1.22, z + .56, 1.66, .05, .07, lamp);
    }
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

let sharedMaterial;

export function createHouse(scene, cx = 7, cz = -3) {
  const pieces = [];
  sharedMaterial ??= warehouseMaterial();
  for (let row = 0; row < 3; row++) {
    for (let col = 0; col < 6; col++) {
      const piece = new THREE.Group();
      piece.position.set(cx + (col - 2.5) * bay, (row + .5) * floorHeight, cz);
      piece.userData = { row, col, half: new THREE.Vector3(bay, floorHeight, depth).multiplyScalar(.5) };
      piece.add(new THREE.Mesh(section(row, col), sharedMaterial));
      scene.add(piece);
      pieces.push(piece);
    }
  }
  return { pieces, kind: 'hall' };
}
