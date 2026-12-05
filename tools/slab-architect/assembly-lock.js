// The outermost locked ancestor is the construction unit selected by a slab hit.
export function lockedAssemblyFor(groups,id){
 let result=null;const seen=new Set();
 while(id&&!seen.has(id)){seen.add(id);const group=groups.find(g=>g.id===id);if(!group)break;if(group.locked)result=group.id;id=group.parentId;}
 return result;
}
