// Keep canvas input out of menus; Scroll and trackpad bursts never fire spells.
export function bindSpellMouse({canvas,documentTarget=document,windowTarget=window,casting,cameraSystem,canInteract,onHeldChange=()=>{},canRelease=()=>true,now=()=>performance.now()}){
 let held=false,pending=false,lastWheel=-Infinity;
 function release(){held=false;onHeldChange(false);if(canRelease())casting.release();}
 function down(e){if(e.button!==0||!canInteract())return;e.preventDefault();held=true;onHeldChange(true);if(cameraSystem.isLocked){casting.press();}else{pending=true;cameraSystem.relockPointer();}}
 function up(e){if(e.button===0)release();}
 function lock(){if(cameraSystem.isLocked){if(pending&&canInteract()){pending=false;casting.press();if(!held&&canRelease())casting.release();}}else{pending=false;release();casting.cancel();}}
 function wheel(e){if(!canInteract()||!(e.deltaY||e.deltaX)||e.ctrlKey||e.metaKey)return;e.preventDefault();const time=now();if(time-lastWheel<160)return;lastWheel=time;pending=false;release();casting.cycle(Math.sign(e.deltaY||e.deltaX));}
 function blur(){pending=false;release();casting.cancel();}
 canvas.addEventListener('pointerdown',down);canvas.addEventListener('wheel',wheel,{passive:false});windowTarget.addEventListener('pointerup',up);windowTarget.addEventListener('pointercancel',blur);windowTarget.addEventListener('blur',blur);documentTarget.addEventListener('pointerlockchange',lock);
 return {dispose(){canvas.removeEventListener('pointerdown',down);canvas.removeEventListener('wheel',wheel);windowTarget.removeEventListener('pointerup',up);windowTarget.removeEventListener('pointercancel',blur);windowTarget.removeEventListener('blur',blur);documentTarget.removeEventListener('pointerlockchange',lock);blur();}};
}
