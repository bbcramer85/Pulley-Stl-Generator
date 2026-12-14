import * as T from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { driveLayout, beltPath } from "./drive-layout.js";

const tau = 2 * Math.PI;
const iron = 0x314242, steel = 0xa8b7b6, brass = 0xd8a14b, enamel = 0x176655;
const green = 0x278469, red = 0xb43d2c, cream = 0xf4e4b9, black = 0x242a30;
const rubber = 0x272c30, leather = 0x653221;
const axisZ = new T.Vector3(0, 0, 1);
const axisY = new T.Vector3(0, 1, 0);

export function buildDrive({ stages, tractor, wheelDiaIn }) {
  const { runs, wheel, height, end } = driveLayout(stages, tractor, wheelDiaIn);
  const root = new T.Group();
  const materials = new Map();
  const spin = [], picks = [], belts = [];
  const cube = new T.BoxGeometry();
  const round = new T.CylinderGeometry(1, 1, 1, 40);
  const hex = new T.CylinderGeometry(1, 1, 1, 6);

  function material(color) {
    if (!materials.has(color)) materials.set(color, new T.MeshPhongMaterial({
      color, shininess: color === steel || color === brass ? 55 : 20,
      specular: color === rubber || color === black ? 0x101010 : 0x44423b,
    }));
    return materials.get(color);
  }
  function put(parent, obj, x, y, z) {
    obj.position.set(x,y,z);
    parent.add(obj);
    return obj;
  }
  function group(parent, x, y, z) {
    return put(parent, new T.Group(), x, y, z);
  }
  function mesh(parent, geometry, color, x, y, z) {
    return put(parent, new T.Mesh(geometry, material(color)), x, y, z);
  }
  function box(parent, color, x, y, z, w, h, d, bevel = 0) {
    if (bevel) return mesh(parent, new RoundedBoxGeometry(w,h,d,2,bevel),color,x,y,z);
    const obj = mesh(parent, cube, color, x, y, z);
    obj.scale.set(w,h,d);
    return obj;
  }
  function cylinder(parent, color, x, y, z, radius, length, axis = "z", geometry = round) {
    const obj = mesh(parent, geometry, color, x, y, z);
    obj.scale.set(radius,length,radius);
    if (axis === "z") obj.rotation.x = Math.PI / 2;
    if (axis === "x") obj.rotation.z = Math.PI / 2;
    return obj;
  }
  function ring(parent, color, radius, thickness, z = 0) {
    return mesh(parent, new T.TorusGeometry(radius, thickness, 8, 56), color, 0, 0, z);
  }
  function radial(parent, n, fn) {
    for (let i = 0; i < n; i++) {
      const a = i * tau / n;
      fn(Math.cos(a), Math.sin(a), a, i);
    }
  }

  // One draw call for repeated parts such as tread blocks and spoke sets.
  function repeat(parent, count, geometry, color, transform) {
    const parts = new T.InstancedMesh(geometry, material(color), count);
    const part = new T.Object3D();
    radial(parent, count, (c,s,a,i) => {
      transform(part,c,s,a,i);
      part.updateMatrix();
      parts.setMatrixAt(i,part.matrix);
    });
    parent.add(parts);
  }

  function support(x, h, back, z) {
    box(root,enamel,x,h/2,back,.26,h,.32);
    box(root,green,x,.24,back,.72,.16,.64,.035);
    box(root,green,x,h-.12,back,.52,.28,.48,.06);
    cylinder(root,iron,x,h,back,.21,.57);
    cylinder(root,brass,x,h,back+.28,.16,.09);
    cylinder(root,steel,x,h,(back+z)/2,.069,z-back+.36);
  }

  function spoked(parent, r, color, width) {
    const rim = new T.Shape();
    rim.absarc(0,0,r,0,tau,false);
    const hole = new T.Path();
    hole.absarc(0,0,r*.82,0,tau,true);
    rim.holes.push(hole);
    mesh(parent,new T.ExtrudeGeometry(rim,{depth:width,bevelEnabled:false,curveSegments:28}),color,0,0,-width/2);
    ring(parent,brass,r*.92,Math.min(.022,r*.045),width/2);
    repeat(parent,6,cube,color,(p,c,s,a) => {
      p.position.set(c*r*.46,s*r*.46,0);
      p.scale.set(.83*r,.115*r,width*.52);
      p.rotation.z = a;
    });
  }

  function rotor(run, side, radius, color) {
    const part = group(root,side === "driver" ? run.x : run.end,side === "driver" ? run.y : run.endY,run.z);
    part.name = run.id + "-" + side;
    if (run.gear) {
      const count = Math.max(10,Math.round(radius*36));
      const metal = run.id === "axle" && side === "driver" ? brass : steel;
      cylinder(part,metal,0,0,0,radius-.035,.24);
      cylinder(part,iron,0,0,.12,radius*.73,.03);
      if (run.id === "axle") {
        repeat(part,6,hex,metal,(p,c,s) => {
          p.position.set(c*radius*.53,s*radius*.53,.146);
          p.rotation.x = Math.PI/2;
          p.scale.set(.048,.042,.048);
        });
      }
      repeat(part,count,cube,metal,(p,c,s,a) => {
        p.position.set(c*radius,s*radius,0);
        p.scale.set(.088,Math.PI*radius/count*.91,.23);
        p.rotation.z = a;
      });
      if (side === "driven") part.rotation.z = (count%2 ? 0 : Math.PI/count);
    } else if (radius >= .45) {
      spoked(part, radius, color, .34);
    } else {
      cylinder(part,color,0,0,0,radius,.34);
      ring(part,brass,radius*.81,.016,.17);
    }
    cylinder(part,color,0,0,0,Math.max(.13,radius*.23),.39);
    cylinder(part,brass,0,0,.21,.107,.065);
    cylinder(part,iron,0,0,.25,.067,.05,"z",hex);
    cylinder(part,cream,0,radius*.89,.182,.022,.022);
    spin.push({part, id:run.id, side, axis:axisZ});
    if (run.id === "axle") return;
    // A solid hit disc lets a finger select a rotating wheel between spokes.
    const target = cylinder(part,iron,0,0,.17,radius,.04);
    target.visible = false;
    target.userData.key = run.id + "-" + side;
    picks.push(target);
  }

  function belt(run) {
    const dx = run.end-run.x, dy = run.endY-run.y;
    const plane = group(root,run.x,run.y,run.z);
    plane.rotation.z = Math.atan2(dy,dx);
    const path = beltPath({...run,x:0,end:Math.hypot(dx,dy)});
    const vertices = [], indices = [], uv = [];
    let length = 0;
    path.forEach(([x,y],i) => {
      if (i) {
        const [px,py] = path[i-1];
        length += Math.hypot(x-px,y-py);
        const j = i*2;
        indices.push(j-2,j-1,j,j,j-1,j+1);
      }
      vertices.push(x,y,-.132,x,y,.132);
      uv.push(length,0,length,1);
    });
    const geo = new T.BufferGeometry();
    geo.setAttribute("position",new T.Float32BufferAttribute(vertices,3));
    geo.setAttribute("uv",new T.Float32BufferAttribute(uv,2));
    geo.setIndex(indices);
    geo.computeVertexNormals();
    const texture = new T.DataTexture(new Uint8Array(128*4),128,1);
    for (let i=0; i<128; i++) {
      texture.image.data.set(i<2 ? [225,181,108,255] : [96,53,34,255], i*4);
    }
    texture.colorSpace=T.SRGBColorSpace;
    texture.wrapS=T.RepeatWrapping;
    texture.repeat.x=1/length;
    texture.needsUpdate=true;
    const mat = new T.MeshPhongMaterial({map:texture,side:T.DoubleSide});
    put(plane,new T.Mesh(geo,mat),0,0,0);
    belts.push({texture,id:run.id,ratio:run.r/length});
    for (const z of [-.132,.132]) {
      const curve = new T.CurvePath();
      for (let i=1; i<path.length; i++) {
        curve.add(new T.LineCurve3(new T.Vector3(...path[i-1],z),new T.Vector3(...path[i],z)));
      }
      mesh(plane,new T.TubeGeometry(curve,128,.016,5,true),leather,0,0,0);
    }
  }

  function engine() {
    const g = group(root,0,tractor ? runs[0]?.y ?? 2.21 : height,tractor ? -2.12 : -1.16);
    if (tractor) g.scale.setScalar(.85);
    box(g,enamel,-.84,-1.19,0,2.9,.42,1.23,.09);
    box(g,brass,-.84,-1,0,2.83,.04,1.19);
    box(g,green,-.89,-.64,0,2.57,.7,1.03,.12);
    box(g,enamel,-1.66,.02,0,1.28,1.19,1.12,.135);
    box(g,green,-1.66,.63,0,1.39,.12,1.21,.04);
    box(g,iron,-1.66,.69,0,1.08,.035,.96,.015);
    cylinder(g,iron,-1.23,0,0,.36,1.35,"x");
    cylinder(g,brass,-.57,0,0,.35,.09,"x");
    cylinder(g,steel,-.29,0,0,.095,.77,"x");
    const length = (tractor ? 3.92 : 2.63) + (runs[0]?.z ?? 0) / g.scale.z;
    cylinder(g,steel,0,0,length/2-1.155,.1,length);
    // Exposed horizontal cylinder, cooling fins and exhaust elbow.
    cylinder(g,iron,-2.44,.03,0,.36,.54,"x");
    for (let i=0;i<5;i++) cylinder(g,steel,-2.32-i*.085,.03,0,.417,.038,"x");
    cylinder(g,brass,-2.74,.03,0,.18,.11,"x");
    cylinder(g,iron,-2.09,.39,-.28,.071,.6,"y");
    for (const z of [-.72,.69]) {
      const fly = group(g,0,0,z);
      spoked(fly,1.095,red,.21);
      cylinder(fly,red,0,0,0,.23,.35);
      cylinder(fly,brass,0,0,.19,.154,.12);
      spin.push({part:fly,axis:axisZ});
    }
    // Stack, brass oiler and inspection plate.
    cylinder(g,iron,-2.09,1.15,-.28,.071,1,"y");
    cylinder(g,iron,-2.09,1.55,-.28,.16,.44,"y");
    cylinder(g,brass,-2.09,1.78,-.28,.168,.05,"y");
    cylinder(g,iron,-2.09,1.84,-.28,.09,.12,"y");
    cylinder(g,brass,-1.26,.78,.36,.044,.28,"y");
    cylinder(g,brass,-1.26,1,.36,.113,.22,"y");
    cylinder(g,cream,-1.26,1.13,.36,.129,.045,"y");
    box(g,brass,-1.7,.04,.563,.75,.36,.039,.019);
    box(g,iron,-1.7,.04,.589,.64,.25,.024);
    for (const dx of [-.23,.23]) cylinder(g,brass,-1.7+dx,.04,.61,.032,.034);
  }

  function churn() {
    const g = group(root,end,height,-1.61);
    const wood = [0xba7338,0xd4914e,0xb8652e,0xcd8644];
    cylinder(g,iron,0,-.83,0,.82,1.19,"y");
    radial(g,20,(c,s,a,i)=>{
      const stave=box(g,wood[i%4],c*.835,-.82,s*.835,.106,1.31,.256,.014);
      stave.rotation.y=-a;
    });
    for (const y of [-.28,-.51,-1.24,-1.4]) {
      cylinder(g,iron,0,y,0,.901,.083,"y");
      cylinder(g,steel,0,y+.038,0,.905,.014,"y");
    }
    cylinder(g,cream,0,-.192,0,.78,.07,"y");
    cylinder(g,steel,0,-.12,0,.54,.18,"y");
    const lid = group(g,0,-.025,0);
    cylinder(lid,iron,0,0,0,.57,.062,"y");
    cylinder(lid,brass,0,.029,0,.29,.043,"y");
    box(lid,cream,0,.05,.42,.08,.028,.18);
    spin.push({part:lid,axis:axisY,id:runs.at(-1)?.id,side:"driven"});
    for (const x of [-.86,.86]) {
      box(g,enamel,x,-.13,0,.147,.67,.23,.05);
      cylinder(g,brass,x,.14,.125,.048,.028);
    }
    box(g,green,0,.14,0,1.88,.145,.28,.043);
    const shaft = 1.8 + (runs.at(-1)?.z ?? 0);
    cylinder(g,steel,0,0,shaft/2,.075,shaft);
    box(g,enamel,0,.06,0,.53,.49,.6,.1);
    cylinder(g,brass,0,.055,.3,.164,.084);
  }

  function tractorBody() {
    const nose = Math.min(-1.73,end-4.1);
    const g = group(root,0,0,-2.12);
    function tire(x,z,r,rear) {
      const hub = group(g,x,r,z);
      hub.name = rear ? "rear-wheel" : "front-wheel";
      const w = rear ? .61 : .36;
      cylinder(hub,rubber,0,0,0,r*.89,w);
      ring(hub,black,r*.75,r*.19);
      repeat(hub, rear?28:18,cube,black,(p,c,s,a) => {
        p.position.set(c*r*.93,s*r*.93,0);
        p.scale.set(.14*r,.115*r,w*1.07);
        p.rotation.set(.36,0,a,"ZXY");
      });
      for (const side of [-1,1]) {
        cylinder(hub,cream,0,0,side*w*.51,r*.64,.075);
        cylinder(hub,red,0,0,side*w*.6,r*.49,.096);
        cylinder(hub,iron,0,0,side*w*.68,r*.196,.13);
        repeat(hub,6,hex,brass,(p,c,s) => {
          p.position.set(.32*r*c,.32*r*s,side*w*.72);
          p.rotation.x=Math.PI/2;
          p.scale.set(.038,.06,.038);
        });
      }
      spin.push({part:hub,axis:axisZ,id:runs.at(-1)?.id,side:"driven",rate:wheel/r});
    }
    for (const z of [-1.09,1.09]) {
      tire(end,z,wheel,true);
      tire(nose,z,.64,false);
    }
    const span = end-nose;
    box(g,iron,nose+span/2,.79,0,span+.76,.38,1.16,.07);
    cylinder(g,iron,nose,.64,0,.16,2.31);
    const axleLength = 3.5 + (runs.at(-1)?.z ?? 0);
    cylinder(g,steel,end,height,axleLength/2-1.37,.11,axleLength);
    box(g,red,-.71,.997,0,3.19,.15,1.38,.04);
    box(g,red,nose+span/2,.94,0,span+.75,.12,1.26,.02);
    engine();
    for (const z of [-.79,.79]) {
      box(g,red,end,wheel*2+.1,z*1.37,1.81,.13,.81,.062);
      box(g,red,end,wheel*1.5,z*.82,1.3,wheel+.22,.14,.056);
    }
    box(g,red,end-1.42,1.18,0,2.2,.56,1.2,.09);
    cylinder(g,iron,end-1.9,2.21,0,.058,1.85,"y").rotation.z=-.34;
    const steering=group(g,end-1.59,3.07,0);
    steering.rotation.set(Math.PI/2,0,-.28,"ZXY");
    ring(steering,black,.36,.041);
    box(steering,iron,0,0,0,.72,.06,.045);
    box(g,red,end-.49,1.87,0,1.08,1.68,.98,.11);
    box(g,black,end-.49,2.76,0,.86,.17,1.04,.085);
    box(g,black,end-.07,3.06,0,.15,.69,1.04,.07).rotation.z=-.17;
  }

  if (tractor) {
    tractorBody();
  } else {
    const start = -2.91, finish = end + 1.15;
    const rows = Math.max(4,Math.ceil((Math.max(0,...runs.map(r=>r.z))+3.1)/.95));
    for (let i=0;i<rows;i++) {
      box(root,0x925531,(start+finish)/2,.09,-2.13+i*.95,finish-start,.18,.92,.025);
    }
    engine();
    churn();
  }
  for (const [i,run] of runs.entries()) {
    if (i>0) {
      if (tractor) {
        const shaftEnd = Math.max(run.z,runs[i-1].z) + .1;
        cylinder(root,steel,run.x,run.y,(shaftEnd-2)/2,.085,shaftEnd+2);
        box(root,iron,run.x,(run.y+.8)/2,-1.49,.24,run.y-.55,.31,.04);
      } else {
        const previous = runs[i-1].z;
        support(run.x,height,Math.min(previous,run.z)-.7,Math.max(previous,run.z));
      }
    }
    if (!run.gear) belt(run);
    rotor(run,"driver",run.r,enamel);
    rotor(run,"driven",run.s,green);
  }

  // Project these individual bounds on resize or orbit. A single box includes
  // empty space above the entire drive at the height of the exhaust stack.
  const bounds = new T.Box3().setFromObject(root);
  const parts = [];
  root.traverse(obj => {
    if (!obj.isMesh) return;
    const shape = obj.isInstancedMesh ? obj : obj.geometry;
    if (!shape.boundingBox) shape.computeBoundingBox();
    parts.push(shape.boundingBox.clone().applyMatrix4(obj.matrixWorld));
  });
  const outline = ring(root,0xf4ac35,1,.048);
  outline.visible = false;
  function highlight(key) {
    const hit = picks.find(item=>item.userData.key===key);
    outline.visible = Boolean(hit);
    if (hit) {
      outline.position.copy(hit.parent.position);
      outline.position.z += .23;
      outline.scale.setScalar(hit.scale.x+.055);
    }
  }
  function advance(dt, speeds, engineSpeed) {
    // Slow the entire train together so the fastest shaft remains readable.
    let max = engineSpeed || 0;
    for (const rpm of speeds.values()) if (Number.isFinite(rpm)) max=Math.max(max,Math.abs(rpm));
    const factor = -dt*tau/60 / (1 + max/160);
    for (const {part,axis,id,side,rate=1} of spin) {
      const rpm = id ? speeds.get(id+"-"+side) : side ? 0 : engineSpeed;
      if (Number.isFinite(rpm)) part.rotateOnAxis(axis,rpm*factor*rate);
    }
    for (const {texture,id,ratio} of belts) {
      const rpm = speeds.get(id+"-driver");
      if (Number.isFinite(rpm)) texture.offset.x -= rpm*ratio*factor;
    }
  }
  function dispose() {
    const geometries=new Set([cube,round,hex]);
    root.traverse(obj=>{
      if (obj.isInstancedMesh) obj.dispose();
      if (obj.geometry) geometries.add(obj.geometry);
      if (obj.material?.map) {
        obj.material.map.dispose();
        obj.material.dispose();
      }
    });
    for (const item of [...materials.values(),...geometries]) item.dispose();
  }
  return {root, bounds, parts, picks, runs, highlight, advance, dispose};
}
