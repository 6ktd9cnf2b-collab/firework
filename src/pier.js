import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { createSigns } from './signs.js';
import { promenade } from './pavement.js';
import * as T from 'three';

// One unit is one metre. The water plane is 65 cm below the quay.
export const waterline = -.65;
export const launchPads=[
  {name:'Westkai',x:-8,z:2.8},{name:'Mitte',x:0,z:2.8},{name:'Ostkai',x:11,z:2.8}
];
export const launchPad = new T.Vector3(-8, .24, 2.8);

export function createWater(scene, renderer) {
  const size = new T.Vector2();
  const mirror = new T.PerspectiveCamera();
  const target = new T.WebGLRenderTarget(1, 1, { colorSpace: T.SRGBColorSpace });
  const shader = new T.ShaderMaterial({
    uniforms: { reflection: { value: target.texture }, resolution: { value: size }, time: { value: 0 }, enabled:{value:true} },
    vertexShader: `
      varying vec3 world;
      void main() {
        world = (modelMatrix * vec4(position,1.)).xyz;
        gl_Position = projectionMatrix * viewMatrix * vec4(world,1.);
      }`,
    fragmentShader: `
      uniform sampler2D reflection;
      uniform vec2 resolution;
      uniform float time;
      uniform bool enabled;
      varying vec3 world;
      float random(vec2 p){
        vec3 q = fract(vec3(p.xyx)*vec3(.1031,.103,.0973));
        q += dot(q,q.yzx+33.33);
        return fract((q.x+q.y)*q.z);
      }
      float noise(vec2 p){
        vec2 i=floor(p), f=fract(p);
        f=f*f*(3.-2.*f);
        return mix(mix(random(i),random(i+vec2(1,0)),f.x),
                   mix(random(i+vec2(0,1)),random(i+1.),f.x),f.y);
      }
      void main(){
        vec2 uv=gl_FragCoord.xy/resolution;
        vec2 p=world.xz*vec2(.95,4.2);
        float t=time*.43;
        float a=noise(p*.55+t);
        float b=noise(p*1.3-vec2(t,t*.5)+a);
        float c=noise(p*3.+vec2(-t,t)+b);
        float d=noise(p*6.-t);
        float wave=(a-.5)*.8+(b-.5)*.65+(c-.5)*.45+(d-.5)*.28;
        float fresnel=1.-clamp(normalize(cameraPosition-world).y,0.,1.);
        vec2 q=vec2(uv.x,1.-uv.y)+vec2(.012*(b-.5),wave*.084)*(1.55-fresnel);
        vec3 col=texture2D(reflection,q).rgb;
        col+=texture2D(reflection,q+vec2(.001,.012*wave)).rgb*.46;
        col+=texture2D(reflection,q-vec2(.001,.019*wave)).rgb*.38;
        col*=vec3(.35,.41,.5)*(.35+fresnel*.65)*(.6+c*.44);
        if(!enabled) col=vec3(.008,.015,.037);
        gl_FragColor=vec4(col+vec3(.001,.003,.009)*(1.1+wave),1.);
        #include <colorspace_fragment>
      }`
  });
  const plane = new T.Mesh(new T.PlaneGeometry(1100, 1100), shader);
  plane.rotation.x = -Math.PI / 2;
  plane.position.y = waterline;
  scene.add(plane);
  const angles = new T.Euler(0, 0, 0, 'YXZ');
  return (camera, time, enabled, scale) => {
    shader.uniforms.time.value = time;
    renderer.getDrawingBufferSize(size);
    shader.uniforms.enabled.value=enabled;
    if(!enabled) return;
    target.setSize(Math.ceil(size.x * scale), Math.ceil(size.y * scale));
    mirror.copy(camera);
    mirror.position.y = 2 * waterline - camera.position.y;
    angles.setFromQuaternion(camera.quaternion, 'YXZ');
    mirror.rotation.set(-angles.x, angles.y, -angles.z, 'YXZ');
    plane.visible = false;
    renderer.setRenderTarget(target);
    renderer.render(scene, mirror);
    renderer.setRenderTarget(null);
    plane.visible = true;
  };
}

export function halo(size, color, strength = 1, physicalSize = 1) {
  const material = new T.ShaderMaterial({
    uniforms: { color: {value: new T.Color(color)}, strength: {value: strength} },
    transparent: true, depthWrite: false, blending: T.AdditiveBlending,
    vertexShader: `varying vec2 v;
      void main(){v=uv-.5; vec4 p=modelViewMatrix*vec4(0.,0.,0.,1.);
        p.xy+=v*length(modelMatrix[0].xyz);
        gl_Position=projectionMatrix*p;}`,
    fragmentShader: `uniform vec3 color; uniform float strength; varying vec2 v;
      void main(){float r=dot(v,v);gl_FragColor=vec4(color*strength*
        (exp(-r*22.)*.13+exp(-r*155.)*.48+exp(-r*2200.)*2.),1.);}`
  });
  const glow = new T.Mesh(new T.PlaneGeometry(physicalSize, physicalSize), material);
  glow.scale.setScalar(size);
  return glow;
}

export function createPier(scene) {
  const box = new T.BoxGeometry();
  promenade(scene);
  const metal = new T.MeshStandardMaterial({color:0x353942, metalness:.68,roughness:.32});
  const paint = new T.MeshStandardMaterial({color:0xb88945});
  const bulb = new T.MeshBasicMaterial({color:0xffe6bc});
  const parts = new Map();
  function block(x,y,z,w,h,d,m=metal) {
    if (!parts.has(m)) parts.set(m,[]);
    const a = new T.Matrix4().makeScale(w,h,d);
    parts.get(m).push(a.setPosition(x,y,z));
  }

  // The service road connects the pier to the distant shoreline.
  const concrete=new T.MeshStandardMaterial({color:0x545461,roughness:.79});
  block(0,-.55,-63,8,1.1,100,concrete);
  for(const x of [-3.8,3.8]){
    block(x,.69,-63,.075,.08,100);
    block(x,.42,-63,.06,.045,100);
    for(let i=0;i<40;i++){
      const z=-13-i*2.5;
      block(x,.36,z,.09,.72,.09);
      if(i%3===0) block(x,.79,z,.12,.17,.12,bulb);
      if(i%4===0) block(x,-.75,z,1.2,2,1.2,concrete);
    }
  }
  for(const sign of [-1,1]){
    for(let i=0;i<12;i++){
      const x=sign*(5+i*2);
      block(x,.45,-12.75,.09,.9,.09);
      if(i%3===0) block(x,.965,-12.75,.14,.12,.14,bulb);
    }
    block(sign*16,.85,-12.75,22.2,.09,.09);
    block(sign*16,.45,-12.75,22.2,.04,.05);
  }
  for (let x=-27; x<=27; x+=2) {
    block(x,-.2,5.08,1.96,.28,.2,metal);
    block(x,-.12,5.19,.67,.085,.02,paint);
    block(x,-.46,5.24,.32,.94,.33);
    block(x,.004,3.8,.87,.008,.075,paint);
  }
  for(const x of [-21,-13,-2,17,21]){
    block(x,.32,4,.34,.64,.34);
    block(x,.66,4,.52,.09,.48);
    block(x,.45,4,.35,.13,.35,paint);
  }
  const fixtures = createSigns(scene);
  const post = mergeGeometries([
    new T.CylinderGeometry(.065, .087, 4.8, 10).translate(0, 2.4, 0),
    new T.CylinderGeometry(.115, .18, .48, 10).translate(0, .24, 0),
    new T.BoxGeometry(1.55, .12, .17).translate(0, 4.8, 0),
    ...[-.65, .65].map(x => new T.BoxGeometry(.52, .16, .4).translate(x, 4.8, 0)),
  ]);
  const lenses = mergeGeometries([-.65, .65].map(x =>
    new T.BoxGeometry(.44, .1, .34).translate(x, 4.67, 0)));
  for (const [x, z] of [[-18.7, 1.6], [15.8, 1.6], [-3, 1]]) {
    const root = new T.Group();
    root.position.set(x, 0, z);
    const bulbs = [new T.Mesh(lenses, bulb)];
    for (const dx of [-.65, .65]) {
      // The visible halo is expanded in the vertex shader. Its source is
      // smaller than the lamp housing, so it never widens the collision box.
      const glow = halo(5, 0xff9638, 1.45, .012);
      // Culling must use the shader's unit quad while collisions use the tiny source.
      glow.geometry.boundingSphere=new T.Sphere(new T.Vector3(),Math.SQRT1_2);
      glow.position.set(dx, 4.66, .16);
      bulbs.push(glow);
    }
    const light = new T.PointLight(0xffb770, 83, 13, 2);
    light.position.set(0, 4.35, 0);
    root.add(new T.Mesh(post, metal), ...bulbs, light);
    scene.add(root);
    fixtures.push({ kind: 'lamp', root, light, bulbs });
  }
  for(const {x,z} of launchPads){
    block(x,.12,z,1.3,.24,1.3);
    for(let i=0;i<5;i++){
      block(x-.48+i*.24,.145,z+.656,.08,.105,.02,bulb);
      block(x-2+i,.01,1,.46,.02,.08,paint);
    }
  }
  for(const [material,list] of parts){
    const mesh=new T.InstancedMesh(box,material,list.length);
    list.forEach((m,i)=>mesh.setMatrixAt(i,m));
    scene.add(mesh);
  }
  scene.add(new T.HemisphereLight(0xbfd6ff,0x806998,1.15));
  const moon=new T.DirectionalLight(0xb4cdff,1.15);
  moon.position.set(-20,25,7);
  scene.add(moon);
  return fixtures;
}
