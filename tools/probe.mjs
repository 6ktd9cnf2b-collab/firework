// Standalone, capped-duration A/B probe. No development server or remote assets.
import { buildSync } from 'esbuild';
import { mkdirSync, writeFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { chromium } from 'playwright';

async function measure(THREE) {
  const renderer = new THREE.WebGLRenderer({ antialias: true });
  renderer.setSize(1920, 1080);
  document.body.appendChild(renderer.domElement);
  const gl = renderer.getContext();
  const debug = gl.getExtension('WEBGL_debug_renderer_info');
  const timer = gl.getExtension('EXT_disjoint_timer_query_webgl2');
  const gpu = gl.getParameter(debug?.UNMASKED_RENDERER_WEBGL ?? gl.RENDERER);
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x050919);
  const camera = new THREE.PerspectiveCamera(54, 16 / 9, 0.1, 100);
  camera.position.set(0, 4, 14);
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(90, 90),
    new THREE.MeshStandardMaterial({ color: 0x9295a5, roughness: 0.64 }));
  ground.rotation.x = -Math.PI / 2;
  const light = new THREE.PointLight(0xff9842, 200);
  light.position.set(0, 5, 0);
  const blocks = new THREE.InstancedMesh(new THREE.BoxGeometry(1.3, 0.95, 1),
    new THREE.MeshStandardMaterial({ color: 0xada6a4 }), 72);
  blocks.frustumCulled = false;
  scene.add(ground, blocks, light, new THREE.HemisphereLight(0x8cbaff, 0x565577, 0.45));

  const vectors = new Float32Array(20000 * 3);
  let seed = 1641;
  function random() {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  }
  for (let i = 0; i < vectors.length; i += 3) {
    const h = random() * 2 - 1, a = random() * Math.PI * 2;
    const r = Math.pow(random(), 0.34), d = Math.sqrt(1 - h * h) * r;
    vectors.set([Math.cos(a) * d, h * r, Math.sin(a) * d], i);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(vectors, 3));
  const points = new THREE.Points(geometry, new THREE.ShaderMaterial({
    vertexShader: `void main() {
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.);
      gl_PointSize = 12. * 14. / gl_Position.w;
    }`,
    fragmentShader: `void main() {
      vec2 d = gl_PointCoord - 0.5;
      float rr = dot(d,d);
      gl_FragColor = vec4(vec3(1.,.51,.1)*(.14*exp(-19.*rr)+exp(-220.*rr)),1.);
    }`,
    blending: THREE.AdditiveBlending, transparent: true, depthWrite: false,
  }));
  scene.add(points);
  const block = new THREE.Object3D();
  function draw(t) {
    points.position.y = 6 - 1.8 * t * t;
    points.scale.setScalar(1 + 3.6 * t);
    light.position.y = points.position.y;
    light.intensity = 350 - 180 * t;
    for (let i = 0; i < blocks.count; i++) {
      const col = Math.floor(i / 2) % 4;
      const age = Math.max(0, t * 1.45 - (i * 13 % 17) / 28);
      const side = i % 2 ? 1 : -1;
      block.rotation.set(age, age * Math.sin(i), age * Math.cos(i));
      block.position.set(side * (4.8 + col * 1.35 - age * (i % 5) * 0.45),
        Math.max(0.65, 0.5 + Math.floor(i / 8) - 5 * age * age), 1.7 * age);
      block.updateMatrix();
      blocks.setMatrixAt(i, block.matrix);
    }
    blocks.instanceMatrix.needsUpdate = true;
    renderer.render(scene, camera);
  }

  function percentiles(times) {
    if (!times.length) return null;
    times.sort((a, b) => a - b);
    return [0.50, 0.95, 0.99].map(q => +times[Math.ceil(q * times.length) - 1].toFixed(3));
  }
  const results = [];
  const pixel = new Uint8Array(4);
  for (const particles of [2000, 20000]) {
    geometry.setDrawRange(0, particles);
    const frame = [], queries = [], gpuTimes = [];
    let last = 0, disjoint = false;
    for (let i = -60; i <= 360; i++) {
      await new Promise(requestAnimationFrame);
      const now = performance.now();
      if (i > 0) frame.push(now - last);
      last = now;
      if (i === 360) break;
      if (timer && i >= 0) {
        const query = gl.createQuery();
        gl.beginQuery(timer.TIME_ELAPSED_EXT, query);
        queries.push(query);
      }
      draw(((i + 120) % 120) / 120);
      if (timer && i >= 0) {
        gl.endQuery(timer.TIME_ELAPSED_EXT);
        disjoint ||= gl.getParameter(timer.GPU_DISJOINT_EXT);
      }
      // A blocking 1x1 read includes GPU completion instead of measuring only command submission.
      gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, pixel);
    }
    if (gl.isContextLost()) throw Error('WebGL context lost');
    for (const q of queries) {
      if (!disjoint && gl.getQueryParameter(q, gl.QUERY_RESULT_AVAILABLE)) {
        gpuTimes.push(gl.getQueryParameter(q, gl.QUERY_RESULT) / 1e6);
      }
      gl.deleteQuery(q);
    }
    results.push({ particles, frameMs: percentiles(frame), gpuMs: percentiles(gpuTimes),
      gpuSamples: gpuTimes.length });
  }
  draw(0.78);
  return { gpu, sync: '1x1 readPixels', three: THREE.REVISION, samples: 360, warmup: 60, quantiles: [50, 95, 99], results };
}

mkdirSync('.build', { recursive: true });
const code = buildSync({
  stdin: { contents: `import * as THREE from 'three'; window.probe = () => (${measure})(THREE);`,
    resolveDir: process.cwd() },
  bundle: true, write: false, minify: true,
}).outputFiles[0].text;
const path = '.build/probe.html';
writeFileSync(path, '<!doctype html><body style="margin:0"><script>' + code + '</script>');
const browser = await chromium.launch({ channel: 'chromium', headless: true,
  args: ['--disable-frame-rate-limit', '--disable-gpu-vsync',
    ...(process.platform === 'darwin' ? ['--use-angle=metal'] : [])] });
try {
  const page = await browser.newPage({ viewport: { width: 1920, height: 1080 } });
  page.on('console', msg => { if (msg.type() === 'error') console.error(msg.text()); });
  await page.goto(pathToFileURL(path).href);
  const report = { timestamp: new Date().toISOString(), chromium: browser.version(),
    ...await page.evaluate(() => window.probe()) };
  await page.screenshot({ path: '.build/probe-web.png' });
  const result = JSON.stringify(report, null, 2);
  writeFileSync('.build/probe-web.json', result);
  console.log(result);
} finally {
  await browser.close();
}
