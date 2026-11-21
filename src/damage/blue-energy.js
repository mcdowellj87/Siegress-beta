import * as T from 'three';
export const ENERGY_BLUE=0x008dff;
export function setBlueInteriorVisible(material,visible){
 for(const m of [].concat(material))if(m?.userData.cherenkovInterior)m.userData.cherenkovInterior.value=visible?1:0;
}
export function blueInterior(material,{woundMask=false}={}){
 material.side=T.DoubleSide;
 const enabled={value:woundMask?0:1},color={value:new T.Color(ENERGY_BLUE)};
 material.userData.cherenkovInterior=enabled;
 material.onBeforeCompile=shader=>{
  shader.uniforms.cherenkovInterior=enabled;shader.uniforms.cherenkovBlue=color;
  if(woundMask){
   shader.vertexShader=shader.vertexShader.replace('#include <common>','#include <common>\nattribute float cutExposure; varying float vCutExposure;').replace('#include <begin_vertex>','#include <begin_vertex>\nvCutExposure = cutExposure;');
  }
  shader.fragmentShader=shader.fragmentShader.replace('#include <common>','#include <common>\nuniform float cherenkovInterior; uniform vec3 cherenkovBlue;'+(woundMask?' varying float vCutExposure;':''));
  const condition='!gl_FrontFacing && ('+(woundMask?'cherenkovInterior > 0.5 || vCutExposure > 0.01':'cherenkovInterior > 0.5')+')';
  // Paint remains on the exterior. Blue is written in linear space so both the
  // game postprocess and direct rendering display the same Cherenkov hue.
  shader.fragmentShader=shader.fragmentShader.replace('#include <tonemapping_fragment>','if ('+condition+') gl_FragColor = vec4(cherenkovBlue, opacity);\n#include <tonemapping_fragment>');
 };
 material.customProgramCacheKey=()=>woundMask?'cherenkov-wounded-volume-v4':'cherenkov-fragment-volume-v4';material.needsUpdate=true;return material;
}
export function createBeam(start,end,width){
 const group=new T.Group(),direction=end.clone().sub(start),length=direction.length();
 group.position.copy(start).add(end).multiplyScalar(.5);group.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),direction.normalize());
 for(const [radius,color,opacity] of [[width*3,ENERGY_BLUE,.12],[width*1.6,ENERGY_BLUE,.35],[width,0x22baff,.8],[width*.3,0xb8f3ff,1]]){
  const mesh=new T.Mesh(new T.CylinderGeometry(radius,radius,length,10,1,true),new T.MeshBasicMaterial({color,transparent:true,opacity,blending:T.AdditiveBlending,depthWrite:false,toneMapped:false}));mesh.userData.opacity=opacity;group.add(mesh);
 }return group;
}
export function addBlueCaps(mesh){
 const position=mesh.geometry.attributes.position,index=mesh.geometry.index,canonical=new Map(),points=[],ids=new Uint32Array(position.count),edges=new Map();
 for(let i=0;i<position.count;i++){const p=new T.Vector3().fromBufferAttribute(position,i),key=[p.x,p.y,p.z].map(v=>Math.round(v*1e6)).join(',');if(!canonical.has(key)){canonical.set(key,points.length);points.push(p);}ids[i]=canonical.get(key);}
 const count=index?index.count:position.count;
 for(let i=0;i<count;i+=3)for(let k=0;k<3;k++){const a=ids[index?index.getX(i+k):i+k],b=ids[index?index.getX(i+(k+1)%3):i+(k+1)%3];if(a===b)continue;const key=Math.min(a,b)+','+Math.max(a,b);if(edges.has(key))edges.delete(key);else edges.set(key,[a,b]);}
 const adjacency=new Map();for(const [a,b]of edges.values()){if(!adjacency.has(a))adjacency.set(a,[]);if(!adjacency.has(b))adjacency.set(b,[]);adjacency.get(a).push(b);adjacency.get(b).push(a);}
 const used=new Set(),vertices=[];const edgeKey=(a,b)=>Math.min(a,b)+','+Math.max(a,b);
 for(const [a,b]of edges.values()){
  if(used.has(edgeKey(a,b)))continue;const loop=[a];let previous=a,current=b,closed=false;
  for(let n=0;n<10000;n++){used.add(edgeKey(previous,current));if(current===a){closed=true;break;}loop.push(current);const next=adjacency.get(current)?.find(v=>v!==previous&&!used.has(edgeKey(current,v)));if(next===undefined)break;previous=current;current=next;}
  if(!closed||loop.length<3)continue;
  const normal=new T.Vector3();for(let i=0;i<loop.length;i++){const p=points[loop[i]],q=points[loop[(i+1)%loop.length]];normal.x+=(p.y-q.y)*(p.z+q.z);normal.y+=(p.z-q.z)*(p.x+q.x);normal.z+=(p.x-q.x)*(p.y+q.y);}
  if(normal.lengthSq()<1e-16)continue;normal.normalize();const u=new T.Vector3().crossVectors(Math.abs(normal.y)<.9?new T.Vector3(0,1,0):new T.Vector3(1,0,0),normal).normalize(),v=new T.Vector3().crossVectors(normal,u);
  const contour=loop.map(id=>new T.Vector2(points[id].dot(u),points[id].dot(v)));
  for(const triangle of T.ShapeUtils.triangulateShape(contour,[]))for(const i of triangle)vertices.push(...points[loop[i]].toArray());
 }
 if(vertices.length){const geometry=new T.BufferGeometry();geometry.setAttribute('position',new T.Float32BufferAttribute(vertices,3));const cap=new T.Mesh(geometry,new T.MeshBasicMaterial({color:ENERGY_BLUE,side:T.DoubleSide,toneMapped:false}));cap.name='Cherenkov blue cut interior';mesh.add(cap);}
}
