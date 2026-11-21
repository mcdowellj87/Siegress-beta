import * as T from 'three';
const triangle=new T.Triangle(),closest=new T.Vector3(),normal=new T.Vector3(),center=new T.Vector3(),contact=new T.Vector3(),edge=new T.Vector3(),offset=new T.Vector3();
const sphere=new T.Sphere(),capHit=new T.Vector3();
// Continuous collision against triangle faces, edges and vertices. Distances are
// measured along a normalized ray, so fast projectiles cannot tunnel between frames.
export function sweepSphereTriangle(ray,maxDistance,radius,a,b,c){
 triangle.set(a,b,c);triangle.closestPointToPoint(ray.origin,closest);
 if(closest.distanceToSquared(ray.origin)<=radius*radius+1e-12)return {distance:0,point:closest.clone()};
 let best=maxDistance+1e-9,point=null;
 function accept(t){if(t<0||t>maxDistance+1e-9||t>=best)return;ray.at(t,center);triangle.closestPointToPoint(center,contact);if(center.distanceToSquared(contact)>radius*radius+1e-8)return;best=t;point=contact.clone();}
 triangle.getNormal(normal);const speed=normal.dot(ray.direction),gap=normal.dot(offset.subVectors(ray.origin,a));
 if(Math.abs(speed)>1e-12)for(const sign of [-1,1])accept((sign*radius-gap)/speed);
 for(const vertex of [a,b,c]){sphere.center.copy(vertex);sphere.radius=radius;if(ray.intersectSphere(sphere,capHit))accept(capHit.clone().sub(ray.origin).dot(ray.direction));}
 for(const [u,v]of [[a,b],[b,c],[c,a]]){
  edge.subVectors(v,u);offset.subVectors(ray.origin,u);const lengthSq=edge.lengthSq();if(lengthSq<1e-16)continue;
  const along=edge.dot(ray.direction),position=edge.dot(offset),dot=ray.direction.dot(offset);
  const A=lengthSq-along*along,B=lengthSq*dot-position*along,C=lengthSq*offset.lengthSq()-position*position-radius*radius*lengthSq;
  const discriminant=B*B-A*C;if(A<1e-12||discriminant<0)continue;
  const t=(-B-Math.sqrt(discriminant))/A,y=position+t*along;if(y>=0&&y<=lengthSq)accept(t);
 }
 return point?{distance:Math.min(maxDistance,best),point}:null;
}
