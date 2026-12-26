import * as THREE from 'three';

// Static scenery shares three draws: the sky, instanced architecture, and light sprites.
export function createHarbor(scene) {
  let seed = 37599;
  function random() {
    seed = (1664525 * seed + 1013904223) >>> 0;
    return seed / 4294967296;
  }
  const clock = { value: 0 };
  const noise = new THREE.DataTexture(Uint8Array.from({ length: 256 ** 2 }, () => random() * 256),
    256, 256, THREE.RedFormat);
  noise.magFilter = noise.minFilter = THREE.LinearFilter;
  noise.wrapS = noise.wrapT = THREE.RepeatWrapping;
  noise.needsUpdate = true;

  const sky = new THREE.Mesh(new THREE.SphereGeometry(1, 32, 16), new THREE.ShaderMaterial({
    uniforms: { noiseMap: { value: noise }, clock },
    side: THREE.BackSide, depthWrite: false,
    vertexShader: `
      varying vec3 ray;
      void main() {
        ray = position;
        vec4 clip = projectionMatrix * vec4(mat3(viewMatrix) * position, 1.);
        gl_Position = clip.xyww;
      }`,
    fragmentShader: `
      varying vec3 ray;
      uniform sampler2D noiseMap;
      uniform float clock;
      float noise(vec2 p) { return texture2D(noiseMap, p).r; }
      float fbm(vec2 p) {
        return .48*noise(p) + .27*noise(p*2.15) + .15*noise(p*4.5) + .10*noise(p*10.1);
      }
      void main() {
        vec3 d = normalize(ray);
        float h = max(0., d.y);
        float glow = smoothstep(-.8, 1., dot(d,vec3(-.5,0.,-.866)));
        vec3 sky = vec3(.012,.026,.072) + vec3(.065,.102,.19)*exp(-h*4.);
        sky += (vec3(.23,.135,.13)+glow*vec3(.18,.075,.05))*exp(-h*12.);
        sky += vec3(.24,.098,.048)*exp(-abs(h-.070)*19.)*glow;
        vec2 uv = d.xz * (.042 / (h+.11)) + vec2(clock*.00019,.24);
        float vapor = fbm(uv);
        float cloud = smoothstep(.40,.81,vapor);
        sky = mix(sky, vec3(.014,.029,.070) + vec3(.14,.08,.14)*exp(-h*7.), cloud*.58);
        sky += vec3(.055,.032,.050)*cloud*exp(-h*4.);
        // Light scattered through a broken veil of high clouds around the moon.
        float angle = distance(d, normalize(vec3(.538,.319,-1.)));
        float halo = exp(-angle*10.);
        sky += vec3(.24,.34,.54) * (.25 + vapor*.38) * halo;
        if (angle < .31) {
          float wisp = noise(uv * vec2(5.,15.) - vec2(clock*.00047,.13));
          float veil = smoothstep(.28,.75, .76*vapor + .24*wisp);
          float disk = 1. - smoothstep(.009,.010,angle);
          sky += vec3(.85,.91,1.) * (disk*.66 + .21*exp(-angle*44.)) * (1.-.72*veil);
          sky += vec3(.12,.17,.22) * veil * halo;
        }
        if (h < .22) {
          float ridge = .019 + .105*fbm(d.xz*.011) + .028*fbm(d.zx*.13);
          float ridge2 = .015 + .078*fbm(d.xz*.015+.35) + .018*fbm(d.zx*.19);
          float mist = exp(-h*14.) * (.48+.52*vapor);
          vec3 slope = vec3(.104,.098,.155) * mist;
          sky = mix(sky,vec3(.087,.095,.166)+vec3(.088,.038,.045)*glow + slope,
                    1.-smoothstep(ridge-.001,ridge+.001,h));
          sky = mix(sky,vec3(.066,.080,.15)+vec3(.04,.023,.04)*glow,
                    1.-smoothstep(ridge2-.001,ridge2+.001,h));
          sky += vec3(.125,.078,.054)*exp(-h*26.);
        }
        // Dither the dark gradients to avoid banding on 8-bit displays.
        sky += (fract(52.982 * fract(dot(gl_FragCoord.xy, vec2(.06711,.005837))))-.5)/255.;
        gl_FragColor = vec4(sky,1.);
      }`,
  }));
  sky.frustumCulled = false;
  sky.renderOrder = -100;
  scene.add(sky);

  const lights = [], matrices = [], details = [];
  function lamp(x, y, z, size, tint, blink = 0) {
    lights.push(x, y, z, size, tint, blink);
  }
  function box(x, y, z, w, h, depth, type = 0, rotation = 0, roll = 0) {
    const m = new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(0, rotation, roll, 'YXZ'));
    m.scale(new THREE.Vector3(w, h, depth)).setPosition(x, y, z);
    matrices.push(m);
    details.push(w, h, depth, type);
  }
  for (let i = 0; i < 6900; i++) {
    const y = .085 + random() * .915, a = random() * Math.PI * 2;
    const r = Math.sqrt(1 - y * y);
    lamp(Math.sin(a) * r * 550, y * 550, Math.cos(a) * r * 550,
      2 + 8.5 * random() ** 4, -1, random());
  }
  // Three waterfront layers. Leave a low silhouette in the centre of the composition.
  for (const [radius, count, baseHeight] of [[325, 210, 24], [260, 145, 22], [198, 114, 7]]) {
    for (let i = 0; i < count; i++) {
      const a = i * 2 * Math.PI / count;
      const r = radius + random() * 11;
      const x = r * Math.sin(a), z = -r * Math.cos(a);
      const cluster = Math.exp(-(((Math.abs(a > Math.PI ? a - 2 * Math.PI : a) - .56) / .16) ** 2));
      const h = 2 + (.33 + random() ** 1.7) * baseHeight * (.57 + cluster);
      const w = (radius * 6.28 / count) * (.49 + .43 * random());
      const depth = 5 + random() * 4;
      box(x, h / 2 - 1, z, w, h, depth, 1 + random(), -a);
      box(x, h - .6, z, w * .67, .81, depth * .68, 0, -a);
      if (h > 17) {
        box(x, h + 1.1, z, .17, 3.2, .17);
        lamp(x, h + 2.8, z, 16, 2, .4 + random());
        if (i % 3 === 0) box(x, h - 1.6, z, w + .1, .22, depth + .1, -2, -a);
      }
      if (radius === 198) {
        box(x, -.48, z, 14, 1.8, 19, 0, -a);
        // Continue the waterfront inland under the two tower rows, visible from high cameras.
        box(272 * Math.sin(a), -.92, -272 * Math.cos(a), 21, 2, 148, 0, -a);
        for (let j = 0; j < 3; j++) {
          const b = a + j * .017;
          lamp((r - 10) * Math.sin(b), 1.1, -(r - 10) * Math.cos(b), 22, i % 4 ? 1 : 0);
        }
      }
    }
  }

  // Cable-stayed bridge, two pylons with a fan of fine steel cables.
  box(-114, 4.2, -124, 167, .8, 3.4);
  box(-114, 4.42, -122.26, 167, .14, .09, -1);
  for (let x = -194; x < -31; x += 3) lamp(x, 4.7, -122.2, 14, 1);
  for (const x of [-146, -90]) {
    box(x, 11.6, -124, 1.6, 25.2, 2.4);
    box(x, 14.3, -122.76, .64, 19.5, .15, -2);
    lamp(x, 24.3, -124, 22, 2, .65);
    for (let i = 1; i <= 13; i++) {
      for (const side of [-1, 1]) {
        const dx = i * 2 * side, dy = 9 + .72 * i;
        box(x + dx / 2, 4.6 + dy / 2, -124, Math.hypot(dx, dy), .097, .12, -3, 0, Math.atan2(-dy, dx));
      }
    }
  }
  for (let x = -188; x < -31; x += 16) box(x, 1.3, -124, 1, 5.2, 2.6);

  // The eastern end turns inland and vanishes between the houses.
  box(-30, 4.2, -164, 3.4, .8, 83);
  for (let z = -130; z >= -194; z -= 8) {
    box(-30, 1.3, z, 2.6, 5.2, 1);
    lamp(-28.5, 4.7, z, 12, 1);
  }

  const shapes = new THREE.BoxGeometry();
  shapes.setAttribute('detail', new THREE.InstancedBufferAttribute(new Float32Array(details), 4));
  const city = new THREE.InstancedMesh(shapes, new THREE.ShaderMaterial({
    vertexShader: `
      attribute vec4 detail;
      varying vec2 facade;
      varying vec3 meta;
      varying float mist;
      void main() {
        vec4 p = instanceMatrix * vec4(position,1.);
        facade = uv * vec2(abs(normal.x) > .5 ? detail.z : detail.x,detail.y);
        vec3 n = normalize(mat3(instanceMatrix)*normal);
        meta = vec3(detail.w, dot(n,vec3(-.2,.7,.45)), abs(normal.y));
        mist = smoothstep(200.,420.,length(p.xyz-cameraPosition)) * (.42-.005*p.y);
        gl_Position = projectionMatrix * viewMatrix * p;
      }`,
    fragmentShader: `
      varying vec2 facade;
      varying vec3 meta;
      varying float mist;
      float hash(vec2 p) {
        vec3 a = fract(p.xyx * vec3(.1031,.103,.0973));
        a += dot(a,a.yzx + 33.33);
        return fract((a.x + a.y)*a.z);
      }
      void main() {
        vec3 c = vec3(.028,.044,.086) + (meta.y+.3)*vec3(.035,.041,.067);
        float k = meta.x;
        if (k > 0. && meta.z < .5) {
          vec2 coords = facade * vec2(1.05+fract(k*13.),.83+fract(k*23.)*.46);
          vec2 cell = floor(coords);
          float p = hash(cell + k * 235.);
          float row = hash(vec2(cell.y,k));
          vec2 edges = abs(fract(coords) - .5);
          vec2 aa = min(fwidth(coords)*.5,vec2(.31));
          vec2 windowMask = 1.-smoothstep(vec2(.298,.21)-aa,vec2(.298,.21)+aa,edges);
          float lit = smoothstep(.64,.8,p+.21*row);
          vec3 warm = vec3(1.,.71,.38), cold = vec3(.43,.71,1.);
          vec3 tint = mix(warm,cold,smoothstep(.35,.68,fract(k*8.)*.68+row*.32));
          c += tint * lit * (.29+.61*p*p) * windowMask.x * windowMask.y;
        }
        if (k < 0.) c = k < -2.5 ? vec3(.39,.46,.58) : k < -1.5 ? vec3(.36,.73,1.) : vec3(1.,.65,.32);
        gl_FragColor = vec4(mix(c,vec3(.211,.157,.23),mist),1.);
      }`,
  }), matrices.length);
  matrices.forEach((m, i) => city.setMatrixAt(i, m));
  scene.add(city);

  const points = new THREE.BufferGeometry();
  const data = new THREE.InterleavedBuffer(new Float32Array(lights), 6);
  points.setAttribute('position', new THREE.InterleavedBufferAttribute(data, 3, 0));
  points.setAttribute('source', new THREE.InterleavedBufferAttribute(data, 3, 3));
  scene.add(new THREE.Points(points, new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { clock },
    vertexShader: `
      attribute vec3 source;
      uniform float clock;
      varying vec3 tint;
      void main() {
        vec4 p = viewMatrix * vec4(position,1.);
        gl_Position = projectionMatrix * p;
        gl_PointSize = clamp(source.x * 240. / max(1.,-p.z),1.,48.);
        tint = source.y < 0. ? vec3(.58,.68,.94) * smoothstep(40.,155.,position.y) *
          (.39 + .24*sin(clock*(1.+source.z)+source.z*20.)) :
          source.y > 1.5 ? vec3(1.,.087,.045) * (.26+.74*smoothstep(.25,.95,sin(clock*4.+source.z*5.))) :
          source.y > .5 ? vec3(1.,.58,.22) : vec3(.28,.65,1.);
        if (source.y >= 0. && source.y < 1.5) {
          // Small fluctuations in the distant shore lights carry into the reflections.
          tint *= .91 + .09*sin(position.x*1.73 + clock*2.7 + sin(clock*1.2+position.z));
        }
      }`,
    fragmentShader: `
      varying vec3 tint;
      void main() {
        vec2 d = gl_PointCoord-.5;
        float r = dot(d,d);
        gl_FragColor = vec4(tint*(exp(-r*300.)+.21*exp(-r*21.)),1.);
      }`,
  })));
  return seconds => { clock.value = seconds; };
}
