import { budget } from './quality.js';
import * as T from 'three';

const maximum = 512;
// Solid fragments, hot sparks and diffuse dust share one lifetime budget.
const recipes = {
  glass:    { chips: 20, sparks: 0,  dust: 3, color: 0x94dafe },
  lamp:     { chips: 8,  sparks: 28, dust: 4, color: 0xc3cdd9 },
  tree:     { chips: 16, sparks: 0,  dust: 6, color: 0xc58142 },
  sign:     { chips: 10, sparks: 16, dust: 3, color: 0x98a3b6 },
  concrete: { chips: 6,  sparks: 2,  dust: 6, color: 0xb5a99f },
  masonry:  { chips: 18, sparks: 3,  dust: 7, color: 0xb09179 },
};

function solids(scene, name, geometry, material) {
  const mesh = new T.InstancedMesh(geometry, new T.MeshStandardMaterial(material), maximum);
  mesh.name = name;
  mesh.count = 0;
  mesh.frustumCulled = false;
  mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
  mesh.instanceColor = new T.InstancedBufferAttribute(new Float32Array(maximum * 3), 3)
    .setUsage(T.DynamicDrawUsage);
  scene.add(mesh);
  return mesh;
}

// Camera-facing quads also face the mirrored camera during the water pass.
// For sparks, project a short piece of the trajectory onto each view.
function sprites(scene, spark) {
  const geo = new T.InstancedBufferGeometry().copy(new T.PlaneGeometry());
  for (const [name, size] of [['center', 3], ['motion', 4], ['tint', 4]]) {
    geo.setAttribute(name, new T.InstancedBufferAttribute(new Float32Array(maximum * size), size)
      .setUsage(T.DynamicDrawUsage));
  }
  geo.instanceCount = 0;
  const mesh = new T.Mesh(geo, new T.ShaderMaterial({
    transparent: true, depthWrite: false,
    blending: spark ? T.AdditiveBlending : T.NormalBlending,
    vertexShader: `
      attribute vec3 center;
      attribute vec4 motion, tint;
      varying vec4 shade;
      varying vec2 coord;
      void main() {
        vec4 eye = modelViewMatrix * vec4(center, 1.);
        coord = position.xy * 2.;
        shade = tint;
        ${spark ? `
          vec2 speed = (mat3(modelViewMatrix) * motion.xyz).xy;
          float len = length(speed);
          vec2 along = len > .001 ? speed / len : vec2(0., 1.);
          eye.xy += along * (coord.y * motion.w + (coord.y - 1.) * len * .025)
                  + vec2(along.y, -along.x) * coord.x * motion.w;
        ` : 'eye.xy += coord * motion.w;'}
        gl_Position = projectionMatrix * eye;
      }`,
    fragmentShader: `
      varying vec4 shade;
      varying vec2 coord;
      void main() {
        ${spark ? `
          float streak = exp(-12. * coord.x * coord.x) * smoothstep(-1., .85, coord.y);
          float head = exp(-40. * dot(coord - vec2(0.,.77),coord - vec2(0.,.77)));
          gl_FragColor = vec4(shade.rgb * streak + vec3(1.,.88,.5) * head, shade.a);
        ` : `
          float r = dot(coord, coord);
          float fold = sin(9. * coord.x + sin(7. * coord.y)) * sin(10. * coord.y);
          float alpha = (1. - smoothstep(.02, 1., r)) * (.78 + .22 * fold);
          gl_FragColor = vec4(shade.rgb, shade.a * alpha);
        `}
      }`,
  }));
  mesh.name = spark ? 'impact-sparks' : 'impact-dust';
  mesh.frustumCulled = false;
  scene.add(mesh);
  return geo;
}

export function createImpacts(scene, settings) {
  const shards = solids(scene, 'impact-shards', new T.TetrahedronGeometry(.78),
    { roughness: .12, metalness: .28, emissive: 0x132d42 });
  const chips = solids(scene, 'impact-chips', new T.BoxGeometry(), { roughness: .84 });
  const sparks = sprites(scene, true), dust = sprites(scene, false);
  const meshes = [shards, chips], quads = [sparks, dust];
  const transform = new T.Object3D();
  const pool = Array.from({ length: maximum }, () => ({
    p: new T.Vector3(), v: new T.Vector3(), shape: new T.Vector3(), color: new T.Color(),
  }));
  let head = 0, count = 0;
  const limit = () => budget(settings).impacts;
  let emitted=0;
  function trim(n) {
    if (count <= n) return;
    head = (head + count - n) % maximum;
    count = n;
  }

  function emit(kind, pos, seed) {
    const recipe = recipes[kind];
    const random = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
    const amount = Math.min(limit()-emitted,recipe.chips + recipe.sparks + recipe.dust);
    if(amount<=0) return;
    emitted+=amount;
    trim(limit() - amount);
    for (let i = 0; i < amount; i++) {
      const f = pool[(head + count++) % maximum];
      const cloud = i >= recipe.chips + recipe.sparks;
      const hot = !cloud && i >= recipe.chips;
      const angular = kind === 'glass' || kind === 'lamp' || kind === 'sign';
      f.batch = cloud ? dust : hot ? sparks : angular ? shards : chips;
      f.age = 0;
      f.life = cloud ? 2.7 + random() : hot ? .32 + random() * .68 : 1.8 + random() * 1.6;
      f.spin = (random() - .5) * 29;
      f.angle = f.spin;
      f.size = cloud ? .95 + random() : hot ? .055 + random() * .06 : .105 + random() * .24;
      f.p.set(random() - .5, random() - .5, random() * .4).multiplyScalar(.62).add(pos);
      const speed = cloud ? 1.8 : hot ? 17 : 9;
      f.v.set(random() - .5, random() * .8 - .16, random() * .65 - .15).multiplyScalar(speed);
      if (cloud) f.color.setRGB(.37, .33, .29);
      else if (hot) f.color.setRGB(1.7, .49 + random() * .52, .12);
      else {
        f.color.set(recipe.color).multiplyScalar(.5 + random() * .75);
        if (angular) f.shape.set(.68, 1.48, kind === 'glass' ? .06 : .23);
        else if (kind === 'tree') f.shape.set(.22, 1.9, .18);
        else f.shape.set(.96, .72, .87);
      }
      if(kind==='masonry') {
        f.p.x+=3*(random()-.5);
        f.p.z+=3*(random()-.5);
        f.size*=cloud ? 2.45 : 1.65;
      }
    }
  }

  function step(dt) {
    emitted=0;
    trim(limit());
    // Compact survivors in emission order, recycling expired slots in place.
    let remaining = 0;
    for (let i = 0; i < count; i++) {
      const index = (head + i) % maximum;
      const f = pool[index];
      f.age += dt;
      if (f.age >= f.life) continue;
      if (f.batch === dust) {
        f.v.multiplyScalar(Math.exp(-dt * 1.55));
        f.p.x += (settings.wind ?? 0) * .52 * dt;
        f.p.y += .48 * dt;
      } else {
        f.angle += f.spin * dt;
        f.v.y -= 9.81 * dt;
      }
      f.p.addScaledVector(f.v, dt);
      const street = Math.abs(f.p.x)<=56 && f.p.z>=50 && f.p.z<=122;
      if (!street && (Math.abs(f.p.x) > 28 || f.p.z > 5 || f.p.z < -10)) {
        if (f.p.y < -.65) continue;
      } else if (f.p.y < f.size * .3) {
        f.p.y = f.size * .3;
        f.v.multiplyScalar(.63);
        f.v.y = Math.abs(f.v.y) * .4;
        f.spin *= .8;
      }
      const dst = (head + remaining++) % maximum;
      pool[index] = pool[dst];
      pool[dst] = f;
    }
    count = remaining;
  }

  function clear() {
    chips.count = shards.count = dust.instanceCount = sparks.instanceCount = 0;
  }

  function draw(lamps) {
    clear();
    trim(limit());
    if (!count) return;
    for (let i = 0; i < count; i++) {
      const f = pool[(head + i) % maximum];
      const { batch, p, v, color } = f;
      const fade = 1 - T.MathUtils.smoothstep(f.age / f.life, .58, 1);
      if (batch.isInstancedMesh) {
        transform.position.copy(p);
        transform.rotation.set(f.angle, f.angle * .27, f.angle * .68);
        transform.scale.copy(f.shape).multiplyScalar(f.size * fade);
        transform.updateMatrix();
        batch.setMatrixAt(batch.count, transform.matrix);
        batch.setColorAt(batch.count++, color);
      } else {
        const { center, motion, tint } = batch.attributes;
        const j = batch.instanceCount++;
        center.setXYZ(j, p.x, p.y, p.z);
        if (batch === sparks) {
          motion.setXYZW(j, v.x, v.y, v.z, f.size);
          tint.setXYZW(j, color.r, color.g * fade, color.b, fade);
        } else {
          // Relight existing dust with the current bursts, including after the impact.
          let { r, g, b } = color;
          for (const lamp of lamps) {
            if (!lamp.visible || lamp.intensity <= 0) continue;
            const strength = Math.min(.95, lamp.intensity / (380 + 9 * p.distanceToSquared(lamp.position)));
            r += lamp.color.r * strength;
            g += lamp.color.g * strength;
            b += lamp.color.b * strength;
          }
          motion.setXYZW(j, 0, 0, 0, f.size * (.22 + Math.sqrt(f.age)));
          tint.setXYZW(j, r, g, b, fade * .23);
        }
      }
    }
    for (const mesh of meshes) {
      if (mesh.count) mesh.instanceColor.needsUpdate = mesh.instanceMatrix.needsUpdate = true;
    }
    for (const geo of quads) {
      if (!geo.instanceCount) continue;
      const { center, motion, tint } = geo.attributes;
      center.needsUpdate = motion.needsUpdate = tint.needsUpdate = true;
    }
  }

  return { emit, step, draw,
    reset() { head = count = emitted = 0; clear(); },
    get count() { return Math.min(count, limit()); },
    get capacity() { return maximum; },
  };
}
