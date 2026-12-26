import * as T from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const width = 2.36, height = 3, depth = 7;
const stair = 20, lobby = 21, concrete = 22, metal = 23, oak = 24, lamp = 25;
const roof = 26, grille = 27, foliage = 28;
const tile = 256;

// A single material permits one draw per movable apartment. The linear atlas
// packs roughness into green and metalness into blue, as used by Three.js.
function facadeMaterial() {
  const sheets = Array.from({ length: 3 }, () => {
    const canvas = document.createElement('canvas');
    canvas.width = tile * 8;
    canvas.height = tile * 4;
    return canvas.getContext('2d');
  });
  const [base, glow, response] = sheets;
  let seed = 913;
  const random = () => (seed = Math.imul(seed, 1664525) + 1013904223 >>> 0) / 4294967296;
  function paint(ctx, fill, x = 0, y = 0, w = tile, h = tile) {
    ctx.fillStyle = fill;
    ctx.fillRect(x, y, w, h);
  }
  function gradient(c, colors, horizontal = false) {
    const g = c.createLinearGradient(0, 0, horizontal ? tile : 0, horizontal ? 0 : tile);
    colors.forEach((v, i) => g.addColorStop(i / (colors.length - 1), v));
    return g;
  }
  function apartment(index) {
    const lit = index === lobby || index !== stair && random() > .36;
    const cool = !lit || random() > .81;
    const interior = !lit ? ['#0e1420', '#293450', '#0b1322'] : cool ?
      ['#314769', '#adbaca', '#506881'] : ['#844635', '#ffc780', '#86503e'];
    const glass = gradient(base, ['#172330', '#526985', '#0a1622', '#1d2837']);
    paint(base, glass);
    paint(response, '#00302d');
    paint(glow, gradient(glow, interior));

    // Recessed rooms with a side wall, lamp pool, furniture and varying blinds.
    const inset = Math.round(random() * 45);
    paint(glow, '#130f1e55', 0, 0, inset, tile);
    paint(glow, '#1b1b2b4a', inset, 0, 3, tile);
    if (lit) {
      const x = 52 + random() * 152, y = 38 + random() * 34;
      const cone = glow.createRadialGradient(x, y, 0, x, y, 104);
      cone.addColorStop(0, '#fff0bd');
      cone.addColorStop(.15, cool ? '#e3effe91' : '#ffdc9abf');
      cone.addColorStop(1, '#fff9bd00');
      paint(glow, cone);
      paint(glow, '#4e382f', x, 0, 2, y);
      paint(glow, '#fff6dc', x - 11, y, 24, 6);
      if (random() > .5) {
        const left = Math.round(random() * 122) + 8;
        paint(glow, '#25191eb8', left, 92, 54, 41);
        paint(glow, '#afd1dc7c', left + 4, 96, 46, 33);
      }
    }
    const desk = 16 + random() * 122;
    paint(glow, '#0f0b1ac4', desk, 183, 104, 60);
    paint(glow, '#090e18ce', desk - 8, 177, 115, 7);
    if (index !== lobby) {
      for (const end of [0, 1]) {
        const folds = 1 + Math.floor(random() ** 2 * 18);
        for (let k = 0; k < folds; k++) {
          const left = end ? 248 - k * 8 : k * 8;
          paint(glow, '#372a3072', left, 0, 8, 250);
          paint(glow, '#150c2060', left + 5, 0, 3, 250);
        }
      }
      const blind = 12 + Math.floor(random() ** 3 * 128);
      for (let y = 0; y < blind; y += 6) paint(glow, '#14141abe', 0, y, tile, 5);
    }
    const shade = gradient(glow, ['#090915cf', '#130d1500', '#14152130', '#090f20c4']);
    paint(glow, shade);
    // Edge seals, horizontal transom and the two leaves of the sliding doors.
    for (const [x, y, w, h] of [[0, 0, 10, 256], [246, 0, 10, 256], [0, 0, 256, 21],
      [0, 235, 256, 21], [0, 54, 256, 4], [124, 0, 8, 256]]) {
      paint(glow, 'black', x, y, w, h);
      paint(base, '#272732', x, y, w, h);
      paint(response, '#0064bc', x, y, w, h);
    }
  }

  for (let id = 0; id <= foliage; id++) {
    for (const ctx of sheets) {
      ctx.setTransform(1, 0, 0, 1, (id % 8) * tile, Math.floor(id / 8) * tile);
      paint(ctx, '#000');
    }
    if (id <= lobby) {
      apartment(id);
      continue;
    }
    const metalPart = id === metal || id === grille;
    paint(response, metalPart ? '#0071b5' : '#00c300');
    if (id === lamp) {
      paint(glow, '#ffd79c');
    } else if (metalPart) {
      paint(base, '#464650');
      if (id === grille) for (let y = 0; y < tile; y += 13) paint(base, '#171922', 0, y, tile, 9);
    } else if (id === oak) {
      paint(base, '#693d24');
      for (let x = 0; x < tile; x += 16) {
        paint(base, `hsl(26 47% ${36 + random() * 16}%)`, x, 0, 13, tile);
        paint(base, '#fac788', x, 0, 2, tile);
      }
    } else {
      paint(base, id === foliage ? '#30452b' : id === roof ? '#54555c' : '#c7c1b6');
      for (let i = 0; i < 4000; i++) {
        paint(base, i & 1 ? '#ffffff12' : '#100e1922', random() * 253, random() * 253, 2, 2);
      }
    }
  }
  const [map, emissiveMap, packed] = sheets.map((ctx, i) => {
    const texture = new T.CanvasTexture(ctx.canvas);
    if (i !== 2) texture.colorSpace = T.SRGBColorSpace;
    texture.anisotropy = 4;
    return texture;
  });
  return new T.MeshStandardMaterial({
    map, emissive: 0xffffff, emissiveMap, metalness: 1, roughnessMap: packed, metalnessMap: packed,
  });
}

function apartmentGeometry(row, col) {
  const parts = [];
  function panel(x, y, z, w, h, d, tileId, front = tileId, side = tileId) {
    const shape = new T.BoxGeometry(w, h, d);
    const uv = shape.attributes.uv;
    for (let i = 0; i < uv.count; i++) {
      const id = i < 8 ? side : i >= 16 ? front : tileId;
      // Inset the UVs to keep adjacent materials out of downsampled edges.
      uv.setXY(i, (id % 8 + .016 + .968 * uv.getX(i)) / 8,
        1 - (Math.floor(id / 8) + .984 - .968 * uv.getY(i)) / 4);
    }
    parts.push(shape.translate(x, y, z));
  }
  const core = col === 2, end = col === 0 || col === 4;
  const id = core ? (row ? stair : lobby) : row * 4 + (col > 2 ? col - 1 : col);
  const front = depth / 2;
  panel(0, 0, 0, width, height, depth, roof, id, concrete);
  panel(0, 1.38, 0, width, .24, depth + .14, concrete);
  for (const s of [-1, 1]) {
    panel(s * (width / 2 - .09), 0, front + .05, .18, height, .22, core ? oak : concrete);
    if (end) {
      const x = Math.sign(col - 2) * (width / 2 + .01);
      panel(x, .05, s * 1.85, .045, 2.5, 2.65, metal, metal, (id + 9 * s + 20) % 20);
      panel(x, -1.23, s * 1.85, .19, .13, 2.9, concrete);
    }
  }
  if (core) {
    if (row === 0) {
      panel(0, 1.1, front + .68, width, .16, 1.4, metal);
      panel(0, 1.01, front + 1.23, 1.86, .04, .08, lamp);
      for (const x of [-.11, .11]) panel(x, -.43, front + .04, .036, .74, .06, metal);
    } else {
      // Timber sunscreen on the central circulation core.
      for (let x = -.96; x <= .97; x += .24) panel(x, 0, front + .18, .088, height, .32, oak);
      panel(0, -.54, front + .017, 2.1, .05, .04, lamp);
    }
  } else if (row > 0) {
    const offset = (row + (col > 2 ? 1 : 0)) % 2 ? 1.08 : .73;
    const rail = front + offset;
    panel(0, -1.4, front + offset / 2, width, .2, offset + .1, concrete);
    panel(0, -.32, rail, width, .055, .061, metal);
    panel(0, -1.17, rail, width, .04, .04, metal);
    for (let i = 0; i < 10; i++) {
      panel(width * ((i + .5) / 10 - .5), -.8, rail, .025, 1, .028, metal);
    }
    const edge = (end ? 1 : -1) * Math.sign(col - 2) * (width / 2 - .04);
    panel(edge, -.81, front + offset / 2, .08, 1, offset, oak);
    if ((row + col) % 3 === 0) {
      panel(edge * .45, -1.14, rail - .26, .95, .34, .29, roof);
      for (const x of [-.28, 0, .28]) {
        panel(edge * .45 + x, -.91, rail - .26, .29, x ? .28 : .45, .26, foliage);
      }
    }
  } else {
    panel(0, -1.25, front + .04, width, .5, .15, roof);
    panel(0, 1.18, front + .14, 1.8, .045, .15, lamp);
  }
  if (row === 4) {
    panel(0, 1.58, .38, width, .19, depth + 1.5, concrete);
    panel(0, 1.69, .38, width, .05, depth + 1.56, metal);
    if (core || col === 0) {
      panel(0, 2.01, -1.4, 1.85, .6, 1.44, metal, grille);
      panel(0, 2.34, -1.4, 1.92, .08, 1.49, concrete);
    }
  }
  return mergeGeometries(parts);
}

export function createResidence(scene, cx = -13, cz = -4) {
  const pieces = [], material = facadeMaterial();
  for (let row = 0; row < 5; row++) {
    for (let col = 0; col < 5; col++) {
      const piece = new T.Group();
      piece.position.set(cx + (col - 2) * width, (row + .5) * height, cz);
      piece.userData = { row, col, half: new T.Vector3(width, height, depth).multiplyScalar(.5) };
      piece.add(new T.Mesh(apartmentGeometry(row, col), material));
      scene.add(piece);
      pieces.push(piece);
    }
  }
  return { pieces, kind: 'residence' };
}
