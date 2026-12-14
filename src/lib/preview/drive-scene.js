import * as T from "three";
import { buildDrive } from "./drive-model.js";
import { inch } from "./drive-layout.js";

export function driveScene(canvas, select, fallback, showHandles, onFirstFrame) {
  const renderer = new T.WebGLRenderer({canvas, alpha:true, antialias:true});
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  const scene = new T.Scene();
  const camera = new T.OrthographicCamera(-1,1,1,-1,.1,1000);
  const ray = new T.Raycaster();
  const light = new T.DirectionalLight(0xfff3dd, 2.15);
  light.position.set(-3,6,4);
  const fill = new T.DirectionalLight(0xe5f6ff,1.25);
  fill.position.set(2,4,-3);
  scene.add(light, fill, new T.HemisphereLight(0xf4ffff,0xb2aba0,1.64));

  // A soft contact shadow keeps the camera free to turn without a per-frame shadow pass.
  const shade = document.createElement("canvas");
  shade.width = shade.height = 128;
  const ctx = shade.getContext("2d");
  const grad = ctx.createRadialGradient(64,64,0,64,64,64);
  grad.addColorStop(0,"#12302675");
  grad.addColorStop(.58,"#12302642");
  grad.addColorStop(1,"#12302600");
  ctx.fillStyle = grad;
  ctx.fillRect(0,0,128,128);
  const shadow = new T.Mesh(new T.PlaneGeometry(),new T.MeshBasicMaterial({
    map:new T.CanvasTexture(shade),transparent:true,depthWrite:false,
  }));
  shadow.rotation.x = -Math.PI/2;
  scene.add(shadow);

  let width, height, model, signature, options, pointer, tapped;
  let yaw = -.35, pitch = .23;
  const center = new T.Vector3(), size = new T.Vector3();
  let visible = false, previous = 0, frame, capturing = false, disposed = false;
  const speeds = new Map();

  function draw(now) {
    frame = null;
    if (capturing || !model || !visible || !width || !height || document.hidden) return;
    if (!options.paused && options.engineSpeed > 0) {
      model.advance(Math.min(.06,(now-previous)/1000), speeds, options.engineSpeed);
      invalidate();
    }
    previous = now;
    renderer.render(scene,camera);
    onFirstFrame?.();
    onFirstFrame = null;
  }
  function invalidate() {
    if (frame == null) frame = requestAnimationFrame(draw);
  }
  function fit() {
    if (!model || !width || !height) return;
    const a = options.layout ? 0 : yaw;
    const b = options.layout ? 1.08 : pitch;
    camera.position.set(Math.sin(a)*Math.cos(b),Math.sin(b),Math.cos(a)*Math.cos(b));
    camera.position.multiplyScalar(300).add(center);
    camera.lookAt(center);
    camera.updateMatrixWorld();
    const box = new T.Box3(), part = new T.Box3();
    for (const item of model.parts) box.union(part.copy(item).applyMatrix4(camera.matrixWorldInverse));
    const mid = box.getCenter(new T.Vector3());
    const half = Math.max((box.max.x-box.min.x)*height/width, box.max.y-box.min.y)*(options.layout ? .65 : .56);
    camera.top = mid.y + half;
    camera.bottom = mid.y - half;
    camera.right = mid.x + half*width/height;
    camera.left = mid.x - half*width/height;
    camera.updateProjectionMatrix();
    handles();
    invalidate();
  }
  function handles() {
    if (capturing || !options.layout || !width || !height) return;
    const scale = inch * width / (camera.right-camera.left);
    showHandles(model.runs.flatMap((run,index) => {
      if (run.gear) return [];
      const point = new T.Vector3(run.end,run.endY,run.z).project(camera);
      return [{ index, id:run.id, label:options.stages[index].labelIndex,
        left:(point.x+1)*width/2, top:(1-point.y)*height/2,
        scaleX:scale, scaleZ:scale*Math.sin(1.08) }];
    }));
  }
  function resize() {
    if (capturing) return;
    width=canvas.clientWidth;
    height=canvas.clientHeight;
    if (width && height) {
      renderer.setSize(width,height,false);
      fit();
    }
  }
  // Reuse this context so phones don't need a second WebGL renderer.
  function capture(frameHeight = 528) {
    capturing = true;
    const ratio = renderer.getPixelRatio();
    width = 1280;
    height = frameHeight;
    renderer.setDrawingBufferSize(width,height,1);
    fit();
    model.highlight("");
    return {
      paint(ctx,dt,top) {
        if (dt) model.advance(dt,speeds,options.engineSpeed);
        renderer.render(scene,camera);
        ctx.drawImage(canvas,0,top);
      },
      finish() {
        capturing = false;
        if (disposed) return;
        renderer.setPixelRatio(ratio);
        resize();
      },
    };
  }
  function update(next) {
    const reframe = options?.layout !== next.layout || (options?.dragging && !next.dragging);
    options = next;
    const {stages, tractor, wheelDiaIn, selected} = next;
    const key = JSON.stringify([tractor,tractor && wheelDiaIn,
      stages.map(s=>[s.id,s.driver,s.driven,s.twisted,s.centers,s.offset])]);
    if (signature !== key) {
      if (model) {
        scene.remove(model.root);
        model.dispose();
      }
      model = buildDrive(next);
      scene.add(model.root);
      signature = key;
      model.bounds.getCenter(center);
      model.bounds.getSize(size);
      shadow.position.set(center.x,-.015,center.z);
      shadow.scale.set(size.x*1.23,size.z*1.4,1);
      if (next.dragging) handles();
      else fit();
    } else if (reframe) fit();
    speeds.clear();
    for (const stage of stages) {
      speeds.set(stage.id+"-driver",stage.inRpm*stage.inDirection);
      speeds.set(stage.id+"-driven",stage.outRpm*stage.outDirection);
    }
    model.highlight(selected);
    invalidate();
  }
  function reset() {
    yaw=-.35;
    pitch=.23;
    fit();
  }
  function down(e) {
    if (options?.layout || !e.isPrimary || e.button !== 0) return;
    pointer = {id:e.pointerId,x:e.clientX,y:e.clientY,yaw,pitch};
    canvas.setPointerCapture(e.pointerId);
  }
  function move(e) {
    if (pointer?.id !== e.pointerId) return;
    const dx=e.clientX-pointer.x, dy=e.clientY-pointer.y;
    if (!pointer.drag && Math.hypot(dx,dy)<5) return;
    pointer.drag = true;
    yaw = pointer.yaw + dx*.009;
    pitch = Math.max(.025,Math.min(1.35,pointer.pitch+dy*.008));
    fit();
  }
  function up(e) {
    if (pointer?.id !== e.pointerId) return;
    tapped = e.type==="pointerup" && !pointer.drag;
    pointer=null;
  }
  // Touch browsers send a compatibility mouse event after pointerup. Focus
  // on click so that event doesn't immediately dismiss the numeric keyboard.
  function click(e) {
    if (options?.layout || !tapped || !model) return;
    const rect=canvas.getBoundingClientRect();
    ray.setFromCamera({x:2*(e.clientX-rect.left)/rect.width-1,y:1-2*(e.clientY-rect.top)/rect.height},camera);
    const hit=ray.intersectObjects(model.picks,false)[0];
    if (hit) select(hit.object.userData.key);
  }
  const resizeObserver=new ResizeObserver(resize);
  const observer=new IntersectionObserver(([entry])=>{visible=entry.isIntersecting;invalidate();});
  resizeObserver.observe(canvas);
  observer.observe(canvas);
  const events={pointerdown:down,pointermove:move,pointerup:up,pointercancel:up,click,webglcontextlost:fallback};
  for (const [name,handler] of Object.entries(events)) canvas.addEventListener(name,handler);
  document.addEventListener("visibilitychange",invalidate);
  resize();
  function dispose() {
    disposed = true;
    cancelAnimationFrame(frame);
    for (const [name,handler] of Object.entries(events)) canvas.removeEventListener(name,handler);
    document.removeEventListener("visibilitychange",invalidate);
    observer.disconnect();
    resizeObserver.disconnect();
    model?.dispose();
    shadow.geometry.dispose();
    shadow.material.map.dispose();
    shadow.material.dispose();
    renderer.dispose();
  }
  return {update,reset,dispose,capture};
}
