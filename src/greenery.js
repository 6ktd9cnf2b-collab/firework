import { BufferGeometry, Color, DoubleSide, Float32BufferAttribute, Group, Mesh, MeshLambertMaterial, Vector3 } from 'three';

import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

// The stone pots stay on the quay when a trunk snaps at the soil line.
export function createGreenery(scene, square=false) {
  let seed = 963;
  function random() {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  }
  const vertices = [], colors = [], indices = [];
  const up = new Vector3(0, 1, 0), tau = Math.PI * 2;
  const radial = a => new Vector3(Math.cos(a), 0, Math.sin(a));
  const color = new Color();
  function vertex(p, tint, value) {
    vertices.push(p.x, p.y, p.z);
    color.setHex(tint).multiplyScalar(value);
    colors.push(color.r, color.g, color.b);
  }
  function taper(a, b, r1, r2, tint, sides = 5) {
    const start = vertices.length / 3;
    const axis = b.clone().sub(a).normalize();
    const u = new Vector3(1, 0, 0).cross(axis).normalize();
    const v = axis.clone().cross(u);
    for (let j = 0; j < sides; j++) {
      const t = tau * j / sides;
      const out = u.clone().multiplyScalar(Math.cos(t)).addScaledVector(v, Math.sin(t));
      const shade = .68 + .27 * random();
      vertex(a.clone().addScaledVector(out, r1), tint, shade * .81);
      vertex(b.clone().addScaledVector(out, r2), tint, shade);
      const k = start + j * 2, next = start + ((j + 1) % sides) * 2;
      indices.push(k, next, k + 1, k + 1, next, next + 1);
    }
  }
  function leaf(root, direction, width, tint, value) {
    const k = vertices.length / 3;
    const mid = root.clone().addScaledVector(direction, .44);
    mid.y += width * .58;
    const edge = direction.clone().cross(up).normalize().multiplyScalar(width);
    vertex(root, tint, value * .56);
    vertex(mid.clone().sub(edge), tint, value * .92);
    vertex(mid.clone().add(edge), tint, value);
    vertex(root.clone().add(direction), tint, value * 1.16);
    indices.push(k, k + 1, k + 2, k + 1, k + 3, k + 2);
  }

  const pots = [], trees = [];
  const material = new MeshLambertMaterial({ vertexColors: true, side: DoubleSide });
  function takeGeometry() {
    const geometry = new BufferGeometry();
    geometry.setAttribute('position', new Float32BufferAttribute(vertices, 3));
    geometry.setAttribute('color', new Float32BufferAttribute(colors, 3));
    geometry.setIndex(indices);
    geometry.computeVertexNormals();
    vertices.length = colors.length = indices.length = 0;
    return geometry;
  }

  function tree(x, z, scale, palette) {
    const center = y => new Vector3(x, y, z);
    // Flared stone vessel with a recessed bed and a narrow brass band.
    taper(center(0), center(.10), .55, .55, 0x383947, 16);
    taper(center(.10), center(.67), .57, .70, 0x958477, 16);
    taper(center(.58), center(.62), .70, .71, 0xce9b55, 16);
    taper(center(.67), center(.72), .72, .72, 0x544d4d, 16);
    taper(center(.72), center(.67), .72, 0, 0x33231b, 16);
    for (let i = 0; i < 160; i++) {
      const a = random() * tau, root = center(.66).addScaledVector(radial(a), .25 + random() * .36);
      const blade = radial(a + random() - .5).multiplyScalar(.06 + random() * .24);
      blade.y = .13 + .38 * random();
      leaf(root, blade, .018, i % 3 ? 0x799439 : 0xb19d56, .55 + random());
    }
    pots.push(takeGeometry());
    const base = center(.65), fork = center(.65 + 1.45 * scale).addScaledVector(radial(random() * tau), .09);
    taper(base, fork, .16 * scale, .105 * scale, 0x715242, 9);
    const offset = tau * random();
    for (let i = 0; i < 7; i++) {
      const a = offset + 2.4 * i;
      const origin = fork.clone().lerp(base, .11 * random());
      const joint = origin.clone().addScaledVector(radial(a), scale * (.33 + .47 * random()));
      joint.y += scale * (.42 + i * .17 + random() * .27);
      taper(origin, joint, scale * .071, scale * .037, 0x6a5246);
      for (let j = 0; j < 4; j++) {
        const angle = a + j * .9 - 1.35;
        const tip = joint.clone().addScaledVector(radial(angle), scale * (.38 + random() * .54));
        tip.y += scale * (.23 + random() * .8);
        taper(joint, tip, .039 * scale, .012 * scale, 0x806454);
        const tint = palette[Math.floor(random() * palette.length)];
        for (let k = 0; k < 4; k++) {
          const start = tip.clone().lerp(joint, .39 * random());
          const end = start.clone().addScaledVector(radial(angle + k * 1.85), scale * (.28 + random() * .26));
          end.y += scale * (random() * .68 - .13);
          taper(start, end, .014 * scale, .003 * scale, 0x816145, 3);
          for (let l = 0; l < 17; l++) {
            const p = end.clone().lerp(start, random());
            const spread = radial(l * 2.4 + a).multiplyScalar(scale * (.16 + .22 * random()));
            spread.y = scale * (.24 * random() - .13);
            leaf(p, spread, scale * (.046 + random() * .055), tint, (.5 + .13 * i) * (.66 + random() * .65));
          }
        }
      }
    }
    const root = new Group();
    root.position.copy(base);
    root.add(new Mesh(takeGeometry().translate(-x, -base.y, -z), material));
    scene.add(root);
    trees.push({ kind: 'tree', root });
  }

  const olive = [0x809939, 0x94a73c, 0x406d39], maple = [0xbc512c, 0xc07b2c, 0xd9983c];
  if(square){
    for(const x of [-9.2,9.2]){
      tree(x,72.4,1.08,maple);
      tree(x,85,1.13,olive);
    }
  } else {
    tree(-23, -2, 1.17, olive);
    tree(-4.2, -4.8, .83, maple);
    tree(17, .1, 1.05, olive);
    tree(-18, 55, 1.15, maple);
    tree(18, 55, .95, olive);
  }

  scene.add(new Mesh(mergeGeometries(pots), material));
  return trees;
}
