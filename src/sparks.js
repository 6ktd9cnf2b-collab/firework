import { detail, tailPoints } from './quality.js';
import * as T from 'three';
import { flightPoint, shapes, patternAge, drift } from './flight.js';
import { halo } from './pier.js';

const additive = { transparent:true, depthWrite:false, blending:T.AdditiveBlending };
// Each row represents one ballistic strand. A vertex evaluates a slightly older
// sample of the same trajectory, so tails never depend on the display refresh rate.
const tailOffsets=Array.from({length:tailPoints},(_,i)=>{
  const s=i/tailPoints;
  return {s,x:Math.sin(i*53)*s*.19,y:-s*s*.33,z:Math.cos(i*13)*s*.2};
});
function sparkGeometry() {
  const geo = new T.BufferGeometry();
  // gl_VertexID supplies the trajectory index. Three uses the attribute count
  // to bound the draw range, so no per-particle position upload is needed.
  geo.setAttribute('position',new T.BufferAttribute(new Uint8Array(410*96),1));
  geo.boundingSphere=new T.Sphere(new T.Vector3(),100);
  return geo;
}

const burstVertex = `
uniform float samples, wind, clock, radius, shape, alt, duration, seed, height, tail;
uniform vec3 tint, second;
varying vec3 vColor;
float rand(float x){
  vec3 p=fract(vec3(x+seed)*vec3(.1031,.103,.0973));
  p+=dot(p,p.yzx+33.33);
  return fract((p.x+p.y)*p.z);
}
void main() {
  float index=float(gl_VertexID);
  float i=floor(index/samples);
  float s=mod(index,samples)/(samples-1.);
  float j=i*96.+floor(s*95.+.5);
  float n=rand(i), f=rand(i+432.), r=rand(i+820.), b=rand(j+43.);
  float a=6.283185*n, y=2.*f-1.;
  if (shape<0.) {
    // Sample a single ballistic arc per strand, clipping sparks at street level.
    bool jet=shape < -1.5;
    float delay=jet ? r*(duration-1.1) : .04*r;
    float t=clock-delay-s*tail;
    float span=jet ? .69+.86*f : .35+.97*f;
    float life=t/span;
    if(t<0. || life>1. || clock>duration) {
      gl_Position=vec4(0.,0.,2.,1.); gl_PointSize=1.; vColor=vec3(0.); return;
    }
    float reach=jet ? (.12+.42*r)*life : (.27+.73*r)*(1.-exp(-t*5.2));
    float rise=jet ? (.38+.64*f) : .43*f*f;
    vec3 p=vec3(cos(a)*reach,4.*rise*life*(1.-life),sin(a)*reach)*radius;
    p.x+=wind*.28*t*t;
    p.y-=.14*life;
    vec4 eye=modelViewMatrix*vec4(p,1.);
    gl_Position=projectionMatrix*eye;
    gl_PointSize=clamp(height*(.025+.027*b+.042*step(s,.001))/max(2.,-eye.z),1.6,22.);
    float fade=(1.-s)*(1.-smoothstep(.55,1.,life))*(1.-smoothstep(duration-.36,duration,clock));
    vColor=mix(tint,second,.75*f+.25*(1.-life))*fade*(.2+.65*b+2.*step(s,.001));
    return;
  }
  float horizontal=sqrt(1.-y*y);
  vec3 dir=vec3(horizontal*cos(a),y,horizontal*sin(a));

  float branch=mod(i,2.);
  float delay=.06*r;
  float scale=.91+.105*r;
  float fall=.43, speed=2.85, sparkColor=r*r*.8;
  if(shape<.5) {
    scale=.53+.56*r;
    fall=1.78;
    speed=1.9;
    delay+=alt*branch*.48;
  } else if(shape<1.5) {
    if(alt>.5){ scale*=1.-.45*branch; sparkColor=branch; }
    else if(rand(i+1000.)<.16) scale*=.52;
  } else if(shape<2.5) {
    float tilt=alt*(branch-.5)*1.8+.18;
    float angle=i*2.399963;
    dir=vec3(cos(angle),sin(angle)*cos(tilt),sin(angle)*sin(tilt));
    scale=.986+.025*r;
    sparkColor=alt*branch;
    fall=.19;
  } else if(shape<3.5) {
    float arms=2.+alt;
    float angle=6.283185*mod(i,arms)/arms+(n*7.+clock*2.5)*(1.-2.*alt);
    dir=vec3(cos(angle),sin(angle),.23*cos(angle*2.));
    delay+=.38*n;
    scale=.08+.92*n;
    sparkColor=n;
    fall=.18;
  } else if(shape<4.5) {
    float arm=mod(i,11.);
    float angle=mix(arm*6.283185/11.,(arm-5.)*.244,alt)+.038*(r-.5);
    dir=vec3(sin(angle),cos(angle),.34*cos(arm*3.));
    scale=.92+.095*r;
    delay+=.13*rand(arm+140.);
    fall=1.1;
    speed=1.33;
    sparkColor=mod(arm,2.);
  }
  float life=(clock-delay)/duration;
  float endAt=.7+.3*rand(i+2000.);
  float l=s*(.9+.2*b);
  float age=clock-delay-l*tail*(.45+.7*r);
  if (age<0. || life>endAt) {
    gl_Position=vec4(0.,0.,2.,1.); gl_PointSize=1.; vColor=vec3(0.); return;
  }
  float dist=radius*scale*(1.-exp(-age*speed));
  vec3 p=dir*dist;
  if(shape>4.5) {
    float count=5.+4.*alt;
    float arm=mod(i,count);
    float angle=arm*6.283185/count;
    float stage=.55+alt*.062*arm;
    vec3 hub=vec3(sin(angle),cos(angle),.24*sin(angle*2.));
    p=hub*radius*.68*(1.-exp(-min(age,stage)*4.8));
    p+=dir*radius*.32*(1.-exp(-max(0.,age-stage)*4.));
    sparkColor=smoothstep(stage,stage+.4,age);
  }
  vec3 bend=vec3(0.,-age*age*fall,0.);
  bend.x+=wind*.28*age*age+sin(age*4.+a)*age*.12;
  bend+=vec3(b-.5,rand(j+60.)-.5,rand(j+90.)-.5)*scale*l*age*.52;
  p+=bend*(radius/9.2);
  vec4 eye=modelViewMatrix*vec4(p,1.);
  gl_Position=projectionMatrix*eye;
  float px=clamp(height/900.*50./max(4.,-eye.z),.65,4.);
  float head=1.-step(.001,s);
  float glitter=.55+.45*sin(clock*(14.+r*15.)+j*21.);
  float cooling=smoothstep(.44,.94,life);
  float fade=(1.-smoothstep(endAt*.48,endAt,life))*(1.-smoothstep(.0,1.,l));
  fade*=1.-head*.92*smoothstep(.21,.57,life);
  vec3 c=mix(tint,second,clamp(sparkColor+head*.2,0.,1.));
  float spark=step(.93,b)*smoothstep(.1,.45,life);
  c=mix(c,vec3(1.,.96,.82),spark*.78+.12*head);
  c=mix(c,vec3(1.,.51,.21),cooling*.55);
  vColor=c*fade*(.22+.78*glitter)*(.33+.9*r+spark*1.1+head*1.6)
          *mix(.26,1.,smoothstep(.01,.29,age));
  if(shape>1.5) vColor*=shape>3.5 && shape<4.5?.24:.59;
  gl_PointSize=clamp((2.3+2.8*b+head*10.+spark*4.)*px,1.8,46.);
}`;
const sparkFragment = `
uniform float intensity;
varying vec3 vColor;
void main(){
  vec2 d=gl_PointCoord-.5;
  float a=dot(d,d);
  gl_FragColor=vec4(intensity*vColor*(.18*exp(-a*16.)+1.6*exp(-a*100.)),1.);
}`;

function makeLayer(geometry) {
  const uniforms = Object.fromEntries(['intensity','samples','wind','clock','radius','shape','alt','duration','seed','height','tail','tint','second']
    .map(name=>[name,{value:0}]));
  uniforms.tint.value=new T.Color();
  uniforms.second.value=new T.Color();
  const burst = new T.Points(geometry,new T.ShaderMaterial({
    ...additive, uniforms, vertexShader:burstVertex, fragmentShader:sparkFragment
  }));
  burst.frustumCulled=false;
  const path = new T.BufferGeometry();
  path.setAttribute('position',new T.BufferAttribute(new Float32Array(3*tailPoints),3).setUsage(T.DynamicDrawUsage));
  const tail = new T.Points(path,new T.ShaderMaterial({
    ...additive,uniforms:{intensity:uniforms.intensity,tint:uniforms.tint, fade:{value:1},height:uniforms.height},
    vertexShader:`
    varying vec3 vColor;
    uniform vec3 tint;
    uniform float fade,height;
    void main(){
      float i=float(gl_VertexID), s=i/${tailPoints}.;
      vec4 p=modelViewMatrix*vec4(position,1.);
      gl_Position=projectionMatrix*p;
      gl_PointSize=clamp((i==0.?22.:4.+2.*sin(i*54.))*height/800.*50./max(4.,-p.z),1.6,42.);
      vColor=mix(tint,vec3(1.,.9,.65),.37)*fade*(1.-s)*(.65+.37*sin(87.*i));
    }`, fragmentShader:sparkFragment
  }));
  tail.frustumCulled=false;
  const glow=halo(1,0xffffff);
  const wave=new T.Mesh(new T.RingGeometry(.95,1,80),new T.MeshBasicMaterial({
    ...additive,color:0xffcb92,toneMapped:false,
  }));
  wave.rotation.x=-Math.PI/2;
  const group=new T.Group();
  group.add(burst,tail,glow,wave);
  return {group,burst,tail,glow,wave,uniforms};
}

export function createSparks(scene,renderer,settings) {
  const geo=sparkGeometry();
  const pool=[];
  const point=new T.Vector3();
  const stats={particles:0,lights:0,blooms:0};
  function update(active) {
    const height=renderer.domElement.height;
    const {samples,strands}=detail(settings,active.length);
    geo.setDrawRange(0,samples*strands);
    stats.particles=stats.lights=stats.blooms=0;

    for (let k=0;k<active.length;k++) {
      const rocket=active[k], {variant,age,pos,seed}=rocket;
      if(k===pool.length) {
        const layer=makeLayer(geo);
        scene.add(layer.group);
        pool.push(layer);
      }
      const {group,burst,tail,glow,wave,uniforms:u}=pool[k];
      group.visible=true;
      const t=age-variant.flight, radius=rocket.scale.radius;
      const color=u.tint.value.set(variant.color);
      u.second.value.set(variant.secondary);
      u.intensity.value=settings.flash ? .3 : 1;
      u.samples.value=samples;
      u.height.value=height;
      u.seed.value=seed%8192;
      u.wind.value=(rocket.burstWind ?? rocket.wind)*drift;
      u.clock.value=patternAge(rocket);
      u.duration.value=variant.duration;
      u.tail.value=variant.trail*rocket.scale.trail;
      u.radius.value=radius;
      u.shape.value=variant.shape==='fountain' ? -2 : shapes.indexOf(variant.shape);
      u.alt.value=Number(variant.alternate);
      burst.visible=rocket.opened;
      burst.position.copy(pos);
      if (burst.visible) {
        stats.blooms++;
        stats.particles+=geo.drawRange.count;
      }
      wave.visible=variant.shape==='cracker' && t<.48;
      if(wave.visible){
        wave.position.set(pos.x,.035,pos.z);
        wave.scale.setScalar(radius*1.35*(1-Math.exp(-5*t)));
        wave.material.opacity=(1-t/.48)**2*(settings.flash ? .16 : .82);
      }
      tail.visible=variant.flight>0 && t<.63;
      if (tail.visible) {
        const attr=tail.geometry.attributes.position;
        const count=Math.min(attr.count,Math.floor(age*320)+1);
        for(let i=0;i<count;i++) {
          const {s,x,y,z}=tailOffsets[i];
          flightPoint(rocket,Math.min(variant.flight,age)-s*.68*rocket.scale.trail,point);
          attr.setXYZ(i,point.x+x,point.y+y,point.z+z);
        }
        attr.needsUpdate=true;
        tail.geometry.setDrawRange(0,count);
        tail.material.uniforms.fade.value=Math.min(1,1-t/.63);
        stats.particles+=count;
      }
      const flash = Math.exp(-Math.max(0,u.clock.value)*5);
      const jet=variant.shape==='fountain';
      const power = jet ? .43*Math.min(1,variant.duration-t) :
        rocket.opened ? (1.55*flash+.39*Math.exp(-t*1.1)) : .95;
      glow.position.copy(pos);
      glow.scale.setScalar(jet ? radius : rocket.opened ? 3.35*radius : 2.7);
      glow.material.uniforms.color.value.copy(color);
      glow.material.uniforms.strength.value=power*(settings.flash ? .12 : 1)/Math.sqrt(Math.max(1,active.length*.55));
    }
    for(let i=active.length;i<pool.length;i++) pool[i].group.visible=false;
    return stats;
  }
  return {update,stats};
}
