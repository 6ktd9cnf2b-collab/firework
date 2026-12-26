import { budget } from './quality.js';
import * as T from 'three';
import { drift } from './flight.js';

// A shared, tileable noise texture animates the soft volume slices. Each
// slice is depth tested against the city, with opacity fading to zero at its rim.
function spriteMaterial(texture) {
  return new T.ShaderMaterial({
    transparent:true,depthWrite:false,
    uniforms:{mist:{value:texture},light:{value:new T.Color()},age:{value:0},offset:{value:0},density:{value:1}},
    vertexShader:`
      varying vec2 coord;
      void main(){
        coord=uv-.5;
        vec4 eye=modelViewMatrix*vec4(0.,0.,0.,1.);
        eye.xy+=position.xy*length(modelMatrix[0].xyz);
        gl_Position=projectionMatrix*eye;
      }`,
    fragmentShader:`
      varying vec2 coord;
      uniform sampler2D mist;
      uniform vec3 light;
      uniform float age,offset,density;
      float layer(vec2 p){return texture2D(mist,p).r;}
      void main(){
        float r=dot(coord,coord);
        if(r>.245) discard;
        vec2 p=coord*vec2(.07,.105)+offset-vec2(.004,.003)*age;
        float n=layer(p)*.44+layer(p*2.35+age*.003)*.31+layer(p*5.2)*.17+layer(p*11.7)*.08;
        float opacity=smoothstep(.22,.74,n)*(1.-smoothstep(.015,.245,r));
        float a=smoothstep(0.,.58,age)*(1.-smoothstep(1.7,7.,age))*density;
        gl_FragColor=vec4((vec3(.29,.305,.36)+light)*(.58+n*.72),a*opacity);
      }`
  });
}
export function createSmoke(scene,settings) {
  let seed=341;
  const noise=Uint8Array.from({length:128*128},()=> (seed=Math.imul(seed,16807)>>>0)>>>24);
  const texture=new T.DataTexture(noise,128,128,T.RedFormat);
  texture.wrapS=texture.wrapT=T.RepeatWrapping;
  texture.magFilter=texture.minFilter=T.LinearFilter;
  texture.needsUpdate=true;
  const plane=new T.PlaneGeometry();
  const pool=[];
  function oldest(){
    let choice;
    for(const c of pool) if(c.mesh.visible && (!choice || c.age>choice.age)) choice=c;
    return choice;
  }
  function count(){
    let n=0;
    for(const c of pool) if(c.mesh.visible) n++;
    return n;
  }
  function trim(limit){
    let n=count();
    while(n>limit){oldest().mesh.visible=false;n--;}
    return n;
  }
  function emit(r){
    if(!settings.smoke) return;
    const limit=budget(settings).smoke;
    let item=trim(limit)===limit ? oldest() : pool.find(c=>!c.mesh.visible);
    if(!item) {
      const mesh=new T.Mesh(plane,spriteMaterial(texture));
      mesh.frustumCulled=false;
      scene.add(mesh);
      item={mesh,origin:new T.Vector3()};
      pool.push(item);
    }
    const {mesh}=item;
    item.origin.copy(r.pos);
    item.radius=r.scale.radius;
    item.age=0;
    item.shift=0;
    mesh.position.copy(r.pos);
    mesh.material.uniforms.offset.value=(r.seed%4096)/4096;
    mesh.visible=true;
  }
  function step(dt) {
    for(const c of pool) {
      if(!c.mesh.visible) continue;
      c.age+=dt;
      if(c.age>=7 || !settings.smoke) { c.mesh.visible=false; continue; }
      c.shift+=dt*settings.wind;
    }
  }
  function update(lamps) {
    const density=.6/Math.sqrt(Math.max(1,trim(budget(settings).smoke)*.32));
    for(const {mesh,age,shift,radius,origin} of pool) {
      if(!mesh.visible) continue;
      const u=mesh.material.uniforms;
      mesh.position.copy(origin);
      mesh.position.x+=drift*shift*1.8;
      mesh.position.y+=age*.47;
      mesh.position.z+=radius*.22;
      mesh.scale.setScalar(Math.min(radius,13)*(.67+1.18*(1-Math.exp(-age)))+age*1.2);
      u.age.value=age;
      u.density.value=density;
      u.light.value.setRGB(0,0,0);
      for(const source of lamps) {
        const factor=source.intensity/(130+mesh.position.distanceToSquared(source.position)*5);
        const color=source.color;
        const glow=Math.min(.57,factor*.14);
        u.light.value.r+=color.r*glow;
        u.light.value.g+=color.g*glow;
        u.light.value.b+=color.b*glow;
      }
    }
  }
  return {emit,step,update,reset(){for(const item of pool) item.mesh.visible=false;},
    get count(){return count();},
    get centers(){return pool.filter(c=>c.mesh.visible).map(c=>c.mesh.position.toArray());}
  };
}
