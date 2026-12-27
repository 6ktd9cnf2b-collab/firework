// The browser owns the pointer while walking. Release it for menus, on
// loss of focus and on Escape. Touch keeps its independent drag controls.
export function mouseLook(canvas,hud,rig,settings,placement) {
  const centre={x:0,y:0};
  const coarse=matchMedia('(pointer:coarse)');
  let active=false, locked=false;
  function enable(value) {
    active=value;
    hud.classList.toggle('looking',value);
    placement.pointAt(value?centre:null);
  }
  function stop() {
    locked=false;
    enable(false);
    if(document.pointerLockElement===canvas) document.exitPointerLock();
  }
  function start(pointerType) {
    if(rig.mode!=='walk' || settings.paused || active) return;
    // A touch-first device can also have a mouse. Wait for a real canvas
    // click on those devices and leave the pointer free for touch controls.
    if(coarse.matches && pointerType!=='mouse') return;
    // Some browsers restrict pointer lock in local files. Relative motion
    // inside the canvas still works without holding a mouse button.
    enable(true);
    if(coarse.matches) return;
    try {
      canvas.requestPointerLock?.()?.catch(()=>{});
    } catch { /* use ordinary canvas mouse movement */ }
  }
  document.addEventListener('pointerlockchange',()=>{
    if(document.pointerLockElement===canvas){
      if(active) locked=true;
      else document.exitPointerLock();
    } else if(locked) {
      // An earlier unlock can arrive after a reset, while the new lock is
      // pending. Only release a lock acquired by the current session.
      stop();
    }
  });
  document.addEventListener('pointerdown',e=>{
    if(active && e.pointerType==='touch') stop();
  },true);
  document.addEventListener('mousemove',e=>{
    if(!active || (document.pointerLockElement!==canvas && e.target!==canvas)) return;
    if(e.movementX || e.movementY) rig.rotate(e.movementX,e.movementY);
  });
  document.addEventListener('keydown',e=>{
    if(!active) return;
    const action=settings.bindings?.action(e);
    if(e.key==='Escape' || ['#choose','#editor','#help','#challenges','#replay','#pause'].includes(action)) stop();
  },true);
  window.addEventListener('blur',stop);
  canvas.oncontextmenu=e=>{if(rig.mode==='walk') e.preventDefault();};
  return {start,stop,
    get active(){return active;},
    down(e) {
      if(e.button===2) stop();
      else if(e.button===0){
        if(!active) start(e.pointerType);
        else return centre;
      }
    },
  };
}
