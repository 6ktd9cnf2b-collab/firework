import * as T from 'three';

const steel = 0x4d5059, rust = 0x965437, timber = 0xaf7852, concrete = 0x9b9792;

// Only the rear portions of a bay survive. Their positions depend on the
// remaining support below, not on the moving, dislodged facade in front.
export function createRuins(scene, damage) {
  const hall = damage.kind === 'hall';
  const columns = [];
  for (const block of damage.blocks) {
    const { row, col } = block.piece.userData;
    (columns[col] ??= [])[row] = block;
  }
  const shape = new T.BoxGeometry();
  const vertices = shape.getAttribute('position');
  const shading = new T.BufferAttribute(new Float32Array(3 * vertices.count), 3);
  for (let i = 0; i < vertices.count; i++) {
    const brightness = vertices.getY(i) > 0 ? 1 : .53;
    shading.setXYZ(i, brightness, brightness, brightness);
  }
  shape.setAttribute('color', shading);
  const debris = new T.InstancedMesh(shape,
    new T.MeshStandardMaterial({ vertexColors: true, roughness: .88 }), damage.blocks.length * 64);
  debris.count = 0;
  debris.visible = false;
  debris.castShadow = debris.receiveShadow = true;
  scene.add(debris);

  // Uncompressed bays need a slab, seven wall sections, four side supports,
  // a shelf and (in the hall) a crate. Compacted bays use fewer slots.
  const capacity = damage.blocks.length * (hall ? 14 : 13);
  const pool = Array.from({ length: capacity }, () => new T.Box3());
  const boxes = [];
  const transform = new T.Object3D();
  const tint = new T.Color();
  let last = 0;
  function reset() {
    last = debris.count = boxes.length = 0;
    debris.visible = false;
  }

  // Positions relative to the back edge of the slab. Upright structural
  // members have exact box colliders. Tilted cosmetic chips have none.
  function bay(block, base, span, compact, supporting) {
    const { half, row, col } = block.piece.userData;
    let seed = 127 * (row + 1) + 7231 * (col + 2);
    const rand = () => (seed = Math.imul(seed, 1664525) + 1013904223 >>> 0) / 4294967296;
    const origin = block.origin;
    const width = 2 * half.x;
    const depth = half.z + .42 + .94 * rand();
    function part(x, y, z, w, h, d, color, solid = false, slope = 0, yaw = 0) {
      const centre = transform.position;
      centre.set(origin.x + x, base + y, origin.z - half.z + z);
      transform.scale.set(w, h, d);
      transform.rotation.set(0, yaw, slope, 'YXZ');
      transform.updateMatrix();
      debris.setMatrixAt(debris.count, transform.matrix);
      debris.setColorAt(debris.count++, tint.setHex(color));
      if (solid) boxes.push(pool[boxes.length].setFromCenterAndSize(centre, transform.scale));
    }
    const slab = .15;
    part(0, slab / 2, depth / 2, width, slab, depth, concrete, true);
    // Broken courses of masonry or the plastered, painted interior of a flat.
    const wall = hall ? [0x95513a, 0x783c2b, 0x9e5e47] : [0x99978c, 0x80999a, 0xc3b19d];
    const finish = wall[Math.floor(rand() * wall.length)];
    const peak = compact ? span - slab : 1.05 + rand() * .94;
    const side = col % 2 ? 1 : -1;
    const edge = (half.x - .095) * side;
    const divisions = compact ? 3 : 7;
    for (let i = 0; i < divisions; i++) {
      const x = width * ((i + .5) / divisions - .5) * side;
      const h = compact ? peak : peak * (.42 + i / divisions * .51 + .25 * rand());
      part(x, slab + h / 2, .14, width / divisions, h, .28, finish, true);
      if (compact) continue;
      part(x, slab + h, .14, width / divisions, .095, .23, hall ? rust : concrete, false, rand() - .5);
      if (i % 3 === 1) part(x, slab + h + .14, .14, .024, .36, .024, rust, false, rand() - .5);
    }
    // A surviving column supports upper floors until they detach. In a
    // collapsed stack the short edge ribs carry the next layer of rubble.
    for (const x of [edge, -edge]) {
      const h = compact || supporting ? span - slab : peak * (x === edge ? 1.1 : .46);
      part(x, slab + h / 2, 1.35, .18, h, 2.12, finish, true);
      if (!compact) {
        part(x, slab + h / 2, 2.47, .12, h, .14, hall ? steel : timber, true);
        if (hall) part(x, slab + h / 2, 2.56, .19, h, .04, rust);
      }
    }
    if (!compact) {
      // Cargo rack and crates in the hall, a broken timber cabinet in the flat.
      const shelf = hall ? .84 : .54;
      const x = edge * .3;
      part(x, slab + shelf / 2, .64, .94, shelf, .64, hall ? timber : 0x845d41, true);
      for (let i = 1; i <= 3; i++) {
        part(x, slab + shelf * i / 3 - .04, .98, .93, .052, .05, hall ? rust : timber);
      }
      if (hall) {
        part(x - .13, slab + shelf + .16, .69, .48, .32, .42, 0x96623e, true);
        part(x + .22, slab + shelf / 2, 1.01, .04, shelf, .02, steel);
      } else {
        part(x - .12, slab + shelf + .04, .74, .55, .08, .33, 0xc9bbab);
        part(edge, slab + .44, 2.08, .23, .052, .74, timber);
      }
    }
    // Each tilted fragment touches the slab at its lowest corner.
    const palette = [finish, concrete, hall ? rust : timber, steel];
    for (let i = 0; i < (compact ? 6 : 16); i++) {
      const w = .11 + .41 * rand(), h = .07 + .15 * rand(), slope = rand() * 1.3 - .65;
      const lift = .5 * (w * Math.abs(Math.sin(slope)) + h * Math.cos(slope));
      part((rand() - .5) * (width - .6), slab + lift, 1.53 + rand() * (depth - 1.86),
        w, h, .13 + .31 * rand(), palette[i % 4], false, slope, rand() * Math.PI);
    }
  }

  function update() {
    // At most 25 segments. Skip all instance uploads during steady frames.
    let mask = 0;
    for (let i = 0; i < damage.blocks.length; i++) if (damage.blocks[i].loose) mask |= 1 << i;
    if (mask === last) return;
    reset();
    if (!mask) return;
    last = mask;
    for (const column of columns) {
      const highestIntact = column.findLastIndex(b => !b.loose);
      let base = 0;
      for (let i = 0; i < column.length; i++) {
        const block = column[i];
        if (!block.loose) {
          base = block.origin.y + block.piece.userData.half.y;
          continue;
        }
        const supporting = i < highestIntact;
        const compact = !supporting && i < column.length - 1;
        const span = compact ? .34 + .06 * ((i + block.piece.userData.col) % 3)
          : block.piece.userData.half.y * 2;
        bay(block, base, span, compact, supporting);
        base += span;
      }
    }
    debris.instanceMatrix.needsUpdate = debris.instanceColor.needsUpdate = true;
    debris.computeBoundingSphere();
    debris.visible = true;
  }
  return {
    update, reset, capacity,
    get colliders() { return boxes; },
    get instances() { return debris.count; },
  };
}
