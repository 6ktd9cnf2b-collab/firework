import * as T from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { halo } from './pier.js';
import { createGreenery } from './greenery.js';
import { createTownDamage } from './townDamage.js';

const shops = [
  ['CAFÉ LUNA','#e9b786','#a72d36'], ['BUCHLADEN','#88acb0','#075760'],
  ['BÄCKEREI','#d99279','#9d3e2e'], ['MARKTHALLE','#e6ce9d','#31684b'],
  ['HOTEL STERN','#a6b4c5','#2a4665'], ['BLUMEN','#e7a5a2','#9d3550'],
  ['EISDIELE','#99b7a5','#24757a'], ['HAFENBAR','#d69c75','#86412f'],
  ['RATHAUS','#ddd0ab','#28484b'],
];
const iron=0x303443, stone=0xd2c3ad, slate=0x344256, brass=0xd89545;
const pi=Math.PI;
function canvasMap(w,h,paint) {
  const canvas=document.createElement('canvas');
  canvas.width=w;
  canvas.height=h;
  paint(canvas.getContext('2d'));
  const texture=new T.CanvasTexture(canvas);
  texture.colorSpace=T.SRGBColorSpace;
  texture.anisotropy=4;
  return texture;
}

// Separate paint and emitted light so a burst still colours the plaster.
function facade(index) {
  const [name,paint,accent]=shops[index];
  function draw(lit) {
    return canvasMap(512,640,c=>{
      const rect=(color,...bounds)=>{c.fillStyle=color;c.fillRect(...bounds);};
      rect(lit?'black':paint,0,0,512,640);
      if(!lit){
        for(let i=0;i<640;i+=13) rect('#543c301b',0,i,512,1);
        for(const x of [0,487]) for(let y=0;y<640;y+=26) rect('#fff2d88c',x,y,25,24);
        for(const y of [0,206,405,614]) {
          rect('#33283987',0,y,512,18);
          rect('#e8d9bc',0,y,512,8);
        }
      }
      function window(x,y,w,h,on,shop=false) {
        if(!lit){
          rect('#37283055',x-11,y-6,w+22,h+29);
          rect('#f1d8b8',x-9,y-9,w+18,h+18);
          rect('#202135',x-4,y-4,w+8,h+8);
          rect('#f6e1bf',x-16,y+h+6,w+32,9);
        }
        const glass=c.createLinearGradient(x,y,x,y+h);
        glass.addColorStop(0,on?'#d58b54':lit?'black':'#536883');
        glass.addColorStop(.33,on?'#ffebc5':lit?'black':'#263556');
        glass.addColorStop(1,on?'#ac5725':lit?'black':'#142039');
        rect(glass,x,y,w,h);
        if(on){
          for(let j=0;j<w;j+=6) rect('#7c371921',x+j,y,3,h);
          if(shop && w>100){
            for(let j=0;j<3;j++){
              const center=x+22+j*48;
              rect('#3c2634',center,y,2,17);
              rect('#703b29',center-9,y+15,20,6);
              rect('#fff5cc',center-6,y+21,14,4);
            }
            for(let j=0;j<w;j+=12){
              const height=9+(j*17+index*11)%30;
              rect('#391f298c',x+j,y+h-height,10,height);
            }
            rect('#372627',x,y+h-10,w,10);
          } else {
            for(const edge of [x,x+w-12]) rect('#85352578',edge,y,12,h);
          }
        }
        const trim=lit?'black':'#393238';
        rect(trim,x+w*.5-2,y,4,h);
        rect(trim,x,y+h*.32,w,4);
        if(!shop) for(const side of [-1,1]) {
          const left=side<0?x-36:x+w+11;
          rect(lit?'black':accent,left,y-5,25,h+9);
          for(let j=0;j<h;j+=8) rect('#0003',left+2,y+j,21,3);
        }
      }
      for(let floor=0;floor<2;floor++) for(let col=0;col<3;col++)
        window(61+col*155,49+floor*196,80,119,(index*7+col*5+floor*3)%11<6);
      rect(lit?'black':accent,28,426,456,187);
      for(const x of [47,321]) window(x,486,144,111,true,true);
      window(225,487,62,121,index%3!==1,true);
      rect(lit?'black':accent,22,413,468,49);
      c.fillStyle='#ffedbe';
      c.font='bold 31px Georgia, serif';
      c.textAlign='center';
      c.fillText(name.split('').join(' '),256,447,419);
    });
  }
  return new T.MeshStandardMaterial({map:draw(false),emissiveMap:draw(true),emissive:0xffffff,
    emissiveIntensity:1.25,roughness:.83});
}

function clockFace() {
  const map=canvasMap(256,256,c=>{
    c.translate(128,128);
    c.fillStyle='#ffe0a2';
    c.fillRect(-128,-128,256,256);
    c.fillStyle='#231c2b';
    for(let i=0;i<60;i++){
      c.rotate(pi/30);
      if(i%5===0) c.fillRect(-4,-118,8,24);
      else c.fillRect(-1,-118,2,8);
    }
    c.rotate(-pi/6);
    c.fillRect(-5,-70,10,75);
    c.rotate(pi/7);
    c.fillRect(-3,-93,6,104);
  });
  return new T.MeshBasicMaterial({map,toneMapped:false});
}

// The market square opens onto cross streets and the promenade at z=50.
export function createTown(scene) {
  const root=new T.Group();
  scene.add(root);
  const blocks=[], fixtures=createGreenery(root,true), batches=new Map(), strings=[], houses=[];
  let owner;
  const solid=new T.MeshStandardMaterial({roughness:.76});
  const luminous=new T.MeshBasicMaterial({toneMapped:false});
  const walls=shops.map((_,i)=>facade(i));
  const box=new T.BoxGeometry(), globe=new T.SphereGeometry(1,8,6);
  const roof=new T.CylinderGeometry(.12,Math.SQRT1_2,1,4).rotateY(pi/4);
  const matrix=new T.Matrix4(), scale=new T.Vector3();
  function part(geometry,material,x,y,z,w,h,d,color,angle=0) {
    if(!batches.has(geometry)) batches.set(geometry,new Map());
    const batch=batches.get(geometry);
    if(!batch.has(material)) batch.set(material,[]);
    matrix.makeRotationY(angle).scale(scale.set(w,h,d)).setPosition(x,y,z);
    const piece={matrix:matrix.clone(),color:new T.Color(color)};
    batch.get(material).push(piece);
    if(owner) owner.parts.push(piece);
  }
  const block=(x,y,z,w,h,d,color,material=solid)=>part(box,material,x,y,z,w,h,d,color);
  function obstacle(x,z,w,d,h) {
    const bounds=new T.Box3(new T.Vector3(x-w/2,0,z-d/2),new T.Vector3(x+w/2,h,z+d/2));
    blocks.push(bounds);
    return bounds;
  }
  // The planters stay in place even when their trees fall.
  for(const s of [-1,1]){
    obstacle(s*18,55,1.44,1.44,.72);
    for(const z of [72.4,85]) obstacle(s*9.2,z,1.44,1.44,.72);
  }
  // Stone borders and brass inlays define the square without raised steps.
  for(const s of [-1,1]){
    for(const x of [6.8,7.18]) block(s*x,.003,85,.12,.006,34,stone);
    for(const z of [69,101]) block(s*3.4,.003,z,6.8,.006,.12,stone);
    for(const x of [25.2,32.8,46]) block(s*x,.003,86,.18,.006,70,stone);
    for(const z of [71,98]) block(s*30,.004,z,49,.008,.18,stone);
    for(let z=52;z<121;z+=4) block(s*29,.005,z,.13,.01,1.8,stone);
    for(const z of [70,99]) for(let i=0;i<7;i++)
      block(s*(26.3+i*.9),.006,z,.48,.012,2.4,stone);
  }
  for(const r of [3.1,3.35,4.7]) {
    const ring=new T.Mesh(new T.RingGeometry(r-.09,r,72),new T.MeshStandardMaterial({color:0xcfa975}));
    ring.rotation.x=-pi/2;
    ring.position.set(0,.01,85);
    root.add(ring);
  }
  let serial=0;
  function building(x,z,w,d,h,material,top=h+2.6) {
    owner={x,z,w,d,h,material,parts:[],box:obstacle(x,z,w,d,top)};
    houses.push(owner);
    block(x,h/2,z,w,h,d,0xffffff,material);
  }
  function house(x,z,w,d,front) {
    const i=serial++%(shops.length-1);
    const h=8.7+((serial*7)%5)*.8;
    building(x,z,w,d,h,walls[i]);
    block(x,.16,z,w+.14,.32,d+.14,iron);
    block(x,h,z,w+.36,.28,d+.36,stone);
    block(x,h*.36,z,w+.22,.15,d+.22,stone);
    part(roof,solid,x,h+1.23,z,w+.62,2.45,d+.62,i%3?slate:0x884639);
    block(x+w*.23,h+2.05,z-d*.22,.68,2.6,.68,0x985446);
    block(x+w*.23,h+3.32,z-d*.22,.84,.18,.84,stone);
    // Striped shop awning facing the square or a cross street.
    const facingX=Math.sin(front), facingZ=Math.cos(front);
    const depth=Math.abs(facingX)>.5?w:d, width=(w+d-depth)*.84/15;
    for(let j=-7;j<=7;j++){
      const dx=facingX*(depth/2+.5)+facingZ*j*width;
      const dz=facingZ*(depth/2+.5)-facingX*j*width;
      part(box,solid,x+dx,h*.275,z+dz,width,.23,1.1,j%2?0xffe6bc:shops[i][2],front);
    }
    for(const s of [-1,1]) for(const row of [.06,.38,.69])
      block(x+s*(w/2-.23),h*row+.24,z,.19,.32,d+.24,stone);
  }
  for(const s of [-1,1]){
    for(const z of [61,109]){
      for(const x of [13,22,39,48]) house(s*x,z,8.94,11,z===61?0:pi);
    }
    for(const z of [77,85,93]){
      house(s*17.5,z,12,7.94,-s*pi/2);
      house(s*39,z,10,7.94,-s*pi/2);
    }
    for(const z of [77,93]) house(s*50,z,7,8,-s*pi/2);
    house(s*4.25,110,8.44,9,pi);
  }
  // Town hall with a four-sided illuminated clock and a copper spire.
  building(0,61,11,10,9,walls.at(-1),19.8);
  block(0,9,61,11.6,.4,10.6,stone);
  for(const x of [-5,5]) block(x,4.5,66,.35,9,.36,stone);
  for(const x of [-1.4,1.4]) block(x,1.21,66.46,.24,2.42,.24,stone);
  block(0,2.43,66.39,3.55,.16,1.18,slate);
  owner.towerStart=owner.parts.length;
  block(0,11.45,61,5,5,5,0xdac29a);
  for(const y of [9.5,13.8,14.2]) block(0,y,61,5.6,.29,5.6,stone);
  const dial=new T.CircleGeometry(1.48,48), face=clockFace();
  const bezel=new T.TorusGeometry(1.57,.14,8,48);
  for(let i=0;i<4;i++){
    const a=i*pi/2, x=Math.sin(a)*2.52, z=61+Math.cos(a)*2.52;
    part(dial,face,x,11.65,z,1,1,1,0xffffff,a);
    part(bezel,solid,x,11.65,z,1,1,1,brass,a);
  }
  part(roof,solid,0,16.3,61,6.1,4.1,6.1,0x28616a);
  block(0,18.9,61,.15,1.6,.15,brass);
  part(globe,luminous,0,19.65,61,.23,.23,.23,0xffd789);
  owner=null;

  const pole=mergeGeometries([
    new T.CylinderGeometry(.054,.092,3.7,10).translate(0,1.85,0),
    new T.CylinderGeometry(.11,.23,.55,10).translate(0,.275,0),
    new T.CylinderGeometry(.29,.1,.24,8).translate(0,3.8,0),
    new T.CylinderGeometry(.08,.38,.25,8).translate(0,4.57,0),
  ]);
  const glass=new T.CylinderGeometry(.24,.18,.56,8);
  const poolMap=canvasMap(128,128,c=>{
    const radial=c.createRadialGradient(64,64,0,64,64,64);
    radial.addColorStop(0,'#ff9947');radial.addColorStop(.52,'#d065272f');radial.addColorStop(1,'#0000');
    c.fillStyle=radial;c.fillRect(0,0,128,128);
  });
  const poolMaterial=new T.MeshBasicMaterial({map:poolMap,transparent:true,opacity:.43,
    depthWrite:false,blending:T.AdditiveBlending});
  function lamp(x,z){
    const post=new T.Group();
    post.position.set(x,0,z);
    const bulb=new T.Mesh(glass,new T.MeshBasicMaterial({color:0xffe4ae,toneMapped:false}));
    bulb.position.y=4.18;
    const glow=halo(5,0xff9944,1.65,.012);
    glow.geometry.boundingSphere=new T.Sphere(new T.Vector3(),Math.SQRT1_2);
    glow.position.copy(bulb.position);
    post.add(new T.Mesh(pole,new T.MeshStandardMaterial({color:iron})),bulb,glow);
    const pool=new T.Mesh(new T.PlaneGeometry(13,13),poolMaterial);
    pool.rotation.x=-pi/2;
    pool.position.set(x,.023,z);
    root.add(post,pool);
    fixtures.push({kind:'lamp',root:post,bulbs:[bulb,glow,pool]});
    return bulb;
  }
  for(const s of [-1,1]){
    const posts=[70,80,90,100].map(z=>lamp(s*8,z));
    for(const z of [73,97]) lamp(s*25,z);
    for(const z of [75,95]){
      const x=s*8.9;
      obstacle(x,z,.85,2.7,.95);
      for(let j=0;j<4;j++) block(x+s*(j*.18-.27),.51,z,.15,.11,2.7,0xbb7445);
      for(const dz of [-1,1]) block(x,.24,z+dz,.57,.48,.14,iron);
      for(let j=0;j<3;j++) block(x+s*.36,.62+.15*j,z,.09,.13,2.7,0xac6036);
    }
    // Hide the cable and lights when either supporting lantern falls.
    for(let i=0;i<3;i++){
      const points=[], lights=[];
      for(let j=0;j<=36;j++){
        const t=j/36, y=3.78-2.8*t*(1-t), z=70+10*(t+i);
        points.push(new T.Vector3(s*8,y,z));
        if(j%2) lights.push(globe.clone().scale(.064,.096,.064).translate(s*8,y-.075,z));
      }
      const curve=new T.CatmullRomCurve3(points);
      const cable=new T.Mesh(new T.TubeGeometry(curve,24,.013,4),new T.MeshStandardMaterial({color:iron}));
      cable.add(new T.Mesh(mergeGeometries(lights),new T.MeshBasicMaterial({color:0xffd489,toneMapped:false})));
      root.add(cable);
      strings.push({cable,left:posts[i],right:posts[i+1]});
    }
  }
  for(const [geometry,byMaterial] of batches) for(const [material,list] of byMaterial){
    const mesh=new T.InstancedMesh(geometry,material,list.length);
    list.forEach((piece,i)=>{
      mesh.setMatrixAt(i,piece.matrix);
      mesh.setColorAt(i,piece.color);
      piece.mesh=mesh;
      piece.index=i;
    });
    mesh.castShadow=material===solid || walls.includes(material);
    root.add(mesh);
  }
  const ray=new T.Ray(), hit=new T.Vector3();
  const damage=createTownDamage(root,houses);
  return {root,fixtures,blocks,damage,
    update(){
      for(const {cable,left,right} of strings) cable.visible=left.visible && right.visible;
    },
    blocked(point,escaping=false) {
      const {x,z}=point;
      return Math.abs(x)>55.55 || z<50.45 || z>121.55 ||
        blocks.some(b=>x>b.min.x-.38 && x<b.max.x+.38 && z>b.min.z-.38 && z<b.max.z+.38) ||
        (!escaping && damage.blocked(point,true));
    },
    occluded(eye,point) {
      ray.origin.copy(eye);
      ray.direction.subVectors(point,eye).normalize();
      const distance=point.distanceToSquared(eye);
      const obstructs=box=>ray.intersectBox(box,hit) && hit.distanceToSquared(eye)<distance;
      return blocks.some(obstructs) || damage.panels.some(obstructs);
    },
  };
}
