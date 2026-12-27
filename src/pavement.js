import * as T from 'three';

// Seamless aggregate, joints and damp patches. A smaller roughness value
// concentrates the lamp reflections without making the asphalt metallic.
function pavementMaps() {
  const size=512;
  const albedo = new Uint8Array(size*size*4), surface=albedo.slice();
  let seed=105;
  const rand=()=> (seed=Math.imul(seed,16807)>>>0)/4294967296;
  for(let y=0;y<size;y++) for(let x=0;x<size;x++) {
    const index=(y*size+x)*4;
    const u=x*Math.PI/256,v=y*Math.PI/256;
    const damp=.5+.24*Math.cos(u*2+Math.sin(v*3))+.12*Math.sin(v*4+u)+.14*Math.sin(u*7-v*5)+.1*rand();
    const grain=rand();
    const wet=T.MathUtils.smoothstep(damp,.38,.68);
    const val=(55+grain*36-15*wet)*((x%256<2||y%128<2) ? .53 : 1);
    albedo.set([val*.91,val*.94,val,255],index);
    const rough=255*(.72-.59*wet+.08*grain);
    surface.set([grain*110+wet*55,rough,0,255],index);
  }
  return [albedo,surface].map((data,index)=>{
    const map=new T.DataTexture(data,size,size);
    map.wrapS=map.wrapT=T.RepeatWrapping;
    map.colorSpace=index?T.NoColorSpace:T.SRGBColorSpace;
    map.magFilter=T.LinearFilter;
    map.minFilter=T.LinearMipMapLinearFilter;
    map.generateMipmaps=true;
    map.anisotropy=4;
    map.needsUpdate=true;
    return map;
  });
}

export function promenade(scene) {
  const [map,surface]=pavementMaps();
  const asphalt=new T.MeshStandardMaterial({map,roughnessMap:surface,bumpMap:surface,bumpScale:.013});
  const concrete=new T.MeshStandardMaterial({color:0x77777e,roughness:.83,bumpMap:surface,bumpScale:.036});
  for(const [z,width,depth] of [[-4,56,18],[86,112,72]]) {
    const quay=new T.Mesh(new T.BoxGeometry(width,2,depth),concrete);
    quay.position.set(0,-1.01,z);
    scene.add(quay);
    const g=new T.PlaneGeometry(width,depth);
    const uv=g.attributes.uv;
    for(let i=0;i<uv.count;i++) uv.setXY(i,uv.getX(i)*width/5,uv.getY(i)*depth/5);
    const road=new T.Mesh(g,asphalt);
    road.rotation.x=-Math.PI/2;
    road.position.z=z;
    scene.add(road);
  }
  // Mooring rings at the water's edge with a brushed-metal highlight.
  const rings=new T.InstancedMesh(new T.TorusGeometry(.24,.041,8,24),
    new T.MeshStandardMaterial({color:0x95969f,roughness:.34,metalness:.78}),14);
  for(let i=0;i<14;i++) rings.setMatrixAt(i,new T.Matrix4().makeTranslation(i*4-26,-.32,5.25));
  scene.add(rings);
}
