// Purple-magenta house marker (#b73bfd), distinct from the pure-magenta monster marker.
export function isSlabBuildingMarkerPixel(r,g,b,a=255){return a>=16&&Math.abs(r-183)<=25&&Math.abs(g-59)<=25&&Math.abs(b-253)<=25;}
export function findSlabBuildingMarker(data,width,height){
 const marked=new Set();for(let i=0;i<width*height;i++){const p=i*4;if(isSlabBuildingMarkerPixel(data[p],data[p+1],data[p+2],data[p+3]))marked.add(i);}
 let best=null;
 while(marked.size){const first=marked.values().next().value,queue=[first];marked.delete(first);let sumX=0,sumY=0,minX=Infinity,minY=Infinity,maxX=-Infinity,maxY=-Infinity;
  for(let n=0;n<queue.length;n++){const i=queue[n],x=i%width,y=Math.floor(i/width);sumX+=x;sumY+=y;minX=Math.min(minX,x);minY=Math.min(minY,y);maxX=Math.max(maxX,x);maxY=Math.max(maxY,y);for(const j of [i-1,i+1,i-width,i+width]){if(j<0||j>=width*height||!marked.has(j)||Math.abs(j%width-x)+Math.abs(Math.floor(j/width)-y)!==1)continue;marked.delete(j);queue.push(j);}}
  if(maxX-minX<=32&&maxY-minY<=32&&queue.length>=4&&(!best||queue.length>best.count))best={x:sumX/queue.length,y:sumY/queue.length,count:queue.length,minX,minY,maxX,maxY};
 }
 return best;
}
