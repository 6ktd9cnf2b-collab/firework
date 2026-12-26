import { createRuins } from './ruins.js';
import * as T from 'three';
import { Damage } from './damage.js';

// Small chips and dust are visual only. Large sections and their collisions live in Damage.
export function structure(scene,house) {
  const capacity=house.pieces.length*24;
  const chips=new T.InstancedMesh(new T.BoxGeometry(),new T.MeshStandardMaterial(),capacity);
  chips.frustumCulled=false;
  chips.instanceMatrix.setUsage(T.DynamicDrawUsage);
  chips.count=0;
  const dustPositions=new T.BufferAttribute(new Float32Array(capacity*3),3).setUsage(T.DynamicDrawUsage);
  const dustGeo=new T.BufferGeometry();
  dustGeo.setAttribute('position',dustPositions);
  dustGeo.setDrawRange(0,0);
  const dust=new T.Points(dustGeo,new T.ShaderMaterial({
    transparent:true,depthWrite:false,
    vertexShader:`
      varying float fade;
      void main(){
        vec4 p=modelViewMatrix*vec4(position,1.);
        gl_Position=projectionMatrix*p;
        float age=position.z;
        gl_PointSize=clamp((.55+age*2.)*1200./max(4.,-p.z),1.,200.);
        fade=.22*(1.-smoothstep(.15,2.4,age));
      }`,
    fragmentShader:`
      varying float fade;
      void main(){
        vec2 d=gl_PointCoord-.5;
        float r=dot(d,d);
        gl_FragColor=vec4(.54,.46,.41,fade*exp(-r*19.));
      }`
  }));
  dust.frustumCulled=false;
  scene.add(chips,dust);
  const fragments=[];
  const transform=new T.Object3D();
  const colors=[0xa75a37,0x76504b,0x929098,0x3c393c,0xff9834].map(c=>new T.Color(c));
  let seed=73;
  const rand=()=> (seed=Math.imul(seed,16807)>>>0)/4294967296;
  function burst(piece){
    for(let i=0;i<24;i++) {
      const p=piece.position.clone();
      p.x+=rand()*2.6-1.3;
      p.y+=rand()*2-1;
      p.z+=3.8;
      const scale=.05+rand()**2*.42;
      chips.setColorAt(fragments.length,colors[i%colors.length]);
      fragments.push({p,origin:p.clone(),v:new T.Vector3((rand()-.5)*8,rand()*6,rand()*3),
        size:scale,spin:(rand()-.5)*12,age:0});
    }
    chips.instanceColor.needsUpdate=true;
    chips.count=fragments.length;
  }
  const damage=new Damage(house,burst);
  const ruins=createRuins(scene,damage);
  let dirty=false;
  return { damage, ruins,
    contains(point) {
      return damage.blocks.some(b=>b.collider.distanceToPoint(point)<.16) ||
        ruins.colliders.some(c=>c.distanceToPoint(point)<.16);
    },
    get motes(){return dustGeo.drawRange.count;},
    reset(){
      damage.reset();
      ruins.reset();
      fragments.length=chips.count=0;
      seed=73;
      dustGeo.setDrawRange(0,0);
      dirty=false;
    },
    step(dt) {
      damage.step(dt);
      for(const f of fragments) {
        if(f.age>2.6) continue;
        f.age+=dt;
        dirty=true;
        f.v.y-=9.81*dt;
        f.p.addScaledVector(f.v,dt);
        const overWater=Math.abs(f.p.x)>28 || f.p.z>5;
        if(!overWater && f.p.y<f.size*.45) {
          f.p.y=f.size*.45;
          f.v.y=Math.abs(f.v.y)*.28;
          f.v.x*=.8;
          f.v.z*=.8;
          f.spin*=.87;
        }
      }
    },
    draw(){
      ruins.update();
      if(!dirty) return;
      let count=0;
      for(let i=0;i<fragments.length;i++) {
        const {p,origin,size,spin,age}=fragments[i];
        transform.position.copy(p);
        if(p.y<-.65) transform.position.y=-250;
        transform.rotation.set(age*spin,spin,age*spin*.7);
        transform.scale.set(size,.55*size,.68*size);
        transform.updateMatrix();
        chips.setMatrixAt(i,transform.matrix);
        if(age<2.4 && i%3===0) {
          dustPositions.setXYZ(count++,origin.x+.7*age*spin,Math.max(1,origin.y-age*age)+age*.35,age);
        }
      }
      dustGeo.setDrawRange(0,count);
      dustPositions.needsUpdate=chips.instanceMatrix.needsUpdate=true;
      dirty=false;
    }
  };
}
