import {createConnectivity} from './connectivity.mjs';
let graph;
self.onmessage=({data})=>{
 try{
  const started=performance.now();
  if(data.type==='init')graph=createConnectivity(data.geometry);
  else if(data.type==='reset')graph.restore();
  else if(data.type==='remove')graph.remove(data.faces);
  const result=graph.analyze();for(const d of result.detached)graph.remove(d.faces);
  self.postMessage({epoch:data.epoch,result:{...result,ms:performance.now()-started}},result.detached.map(d=>d.faces.buffer));
 }catch(error){self.postMessage({epoch:data.epoch,error:error.message});}
};
