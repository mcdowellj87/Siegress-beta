// Slab Architect ink outlines for the game; use the game's shared Three.js instance.
import * as T from 'three';

// Screen-space ink strips: a steady dark stroke with deterministic, subtle kinks.
export function createOutline(){
 const positions=[],starts=[],ends=[],sides=[],jitters=[],indices=[],faceNormalsA=[],faceNormalsB=[];
 let edge=0;
 for(let axis=0;axis<3;axis++)for(const a of [-.5,.5])for(const b of [-.5,.5]){
  const start=[0,0,0],end=[0,0,0],cross=[0,1,2].filter(n=>n!==axis);
  start[axis]=-.5;end[axis]=.5;start[cross[0]]=end[cross[0]]=a;start[cross[1]]=end[cross[1]]=b;
  const normalA=[0,0,0],normalB=[0,0,0];normalA[cross[0]]=Math.sign(a);normalB[cross[1]]=Math.sign(b);
  const base=positions.length/3,steps=32;
  for(let i=0;i<=steps;i++){
   const t=i/steps;
   const jitter=(i===0||i===steps)?0:Math.sin(i*12.9898+edge*78.233)*.6;
   for(const side of [-1,1]){
    positions.push(...start.map((v,n)=>v+(end[n]-v)*t));starts.push(...start);ends.push(...end);sides.push(side);jitters.push(jitter);faceNormalsA.push(...normalA);faceNormalsB.push(...normalB);
   }
   if(i<steps){const k=base+i*2;indices.push(k,k+1,k+2,k+1,k+3,k+2);}
  }
  edge++;
 }
 const geometry=new T.BufferGeometry();
 for(const [name,array,size] of [['position',positions,3],['edgeStart',starts,3],['edgeEnd',ends,3],['side',sides,1],['jitter',jitters,1],['faceNormalA',faceNormalsA,3],['faceNormalB',faceNormalsB,3]])geometry.setAttribute(name,new T.Float32BufferAttribute(array,size));
 geometry.setIndex(indices);
 const material=new T.ShaderMaterial({
  uniforms:{resolution:{value:new T.Vector2(1,1)},ink:{value:new T.Color('#101719')}},
  vertexShader:`
   uniform vec2 resolution;
   attribute vec3 edgeStart,edgeEnd,faceNormalA,faceNormalB;
   varying float visibleEdge;
   attribute float side,jitter;
   void main(){
    vec3 midpoint=(modelViewMatrix*vec4((edgeStart+edgeEnd)*0.5,1.0)).xyz;
    vec3 viewDirection=-midpoint;
    float aFacing=dot(normalMatrix*faceNormalA,viewDirection);
    float bFacing=dot(normalMatrix*faceNormalB,viewDirection);
    visibleEdge=max(aFacing,bFacing)>0.0?1.0:0.0;
    vec4 p=projectionMatrix*modelViewMatrix*vec4(position,1.0);
    vec4 a=projectionMatrix*modelViewMatrix*vec4(edgeStart,1.0);
    vec4 b=projectionMatrix*modelViewMatrix*vec4(edgeEnd,1.0);
    vec2 delta=(b.xy/b.w-a.xy/a.w)*resolution;
    vec2 direction=delta/max(length(delta),0.0001);
    vec2 normal=vec2(-direction.y,direction.x);
    p.xy+=normal*(side*1.65+jitter)*2.0/resolution*p.w;
    gl_Position=p;
   }`,
  fragmentShader:`uniform vec3 ink;varying float visibleEdge;void main(){if(visibleEdge<0.5)discard;gl_FragColor=vec4(ink,1.0);}`,
  side:T.DoubleSide,depthTest:true,depthWrite:false
 });
 const outline=new T.Mesh(geometry,material);outline.renderOrder=1;outline.frustumCulled=false;
 outline.onBeforeRender=(renderer)=>{const canvas=renderer.domElement;material.uniforms.resolution.value.set(canvas.clientWidth,canvas.clientHeight);};
 return outline;
}
