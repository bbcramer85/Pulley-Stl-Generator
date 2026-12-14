import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import modelUrl from './hit-and-miss.glb?url';
import { catalogPreviewMs, viewHoldMs, viewTransitionMs } from '../src/lib/tour-timing.js';

import { cycle, motion, updatePart } from './rocker-mechanics.mjs';

const viewport = document.querySelector('#viewport');
const spinButton = document.querySelector('#spin');
const slider = document.querySelector('#shaft');
const angleLabel = document.querySelector('#angle');
const views = [...document.querySelectorAll('[data-view]')];
const status = document.querySelector('#status');
const tau = 2 * Math.PI;
let playing = false;
let angle = 0;
let needsRender = true;
let exploded = false;

async function start() {
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  let touring = !reducedMotion.matches && !new URLSearchParams(location.search).has('paused');
  let transition = null;
  let orbit;
  function stopTour() {
    touring = false;
    transition = null;
    if (orbit) orbit.autoRotate = false;
  }
  for (const event of ['pointerdown', 'wheel', 'keydown', 'focusin', 'click', 'input', 'change']) {
    document.addEventListener(event, stopTour, { capture: true, passive: true });
  }
  reducedMotion.addEventListener('change', event => {
    if (event.matches) {
      stopTour();
      setPlaying(false);
      window.frameElement?.dispatchEvent(new Event('engine-static'));
    }
  });

  const gltf = await new GLTFLoader().loadAsync(modelUrl);
  const engine = gltf.scene;
  let modelScale=1;
  const parts = [];
  const sectionMeshes = [];
  const sectionHidden = [];
  const sectionPlane = new THREE.Plane(new THREE.Vector3(0,0,1), -0.7);
  let mechanics;
  engine.traverse(node => {
    if (node.userData.pivotRole) parts.push(node);
    if (node.userData.hideInCutaway) sectionHidden.push(node);
    if(node.userData.mechanics) { mechanics = node.userData.mechanics; modelScale=node.userData.modelScale; }
    if (node.isMesh) {
      node.castShadow = true;
      node.receiveShadow = true;
    }
    if (node.userData.pivotRole === 'housing') node.traverse(surface => {
      if (!surface.isMesh) return;
      const sectionMaterial = surface.material.clone();
      sectionMaterial.clippingPlanes = [sectionPlane];
      sectionMaterial.clipShadows = true;
      sectionMaterial.side = THREE.DoubleSide;
      sectionMeshes.push({ surface, original:surface.material, sectionMaterial });
    });
  });
  engine.scale.setScalar(1000 / modelScale);
  if (!mechanics || !sectionMeshes.length) throw new Error('The model is missing its cutaway or pivots.');

  const renderer = new THREE.WebGLRenderer({ antialias: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.75));
  renderer.localClippingEnabled = true;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.04;
  const canvas = renderer.domElement;
  canvas.tabIndex = 0;
  canvas.setAttribute('aria-label','Engine model. Use the arrow keys to orbit, plus and minus to zoom, or Space to spin and pause.');
  viewport.prepend(canvas);

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0xeef2f0);
  
  scene.add(engine);

  const floor = new THREE.Mesh(
    new THREE.PlaneGeometry(20000, 20000),
    new THREE.MeshStandardMaterial({ color: 0xc9d2ce, roughness: 1 }),
  );
  floor.rotation.x = -Math.PI / 2;
  floor.position.y = -0.15;
  floor.receiveShadow = true;
  scene.add(floor);

  scene.add(new THREE.HemisphereLight(0xfff2df, 0x727787, 2.05));
  const key = new THREE.DirectionalLight(0xffe4cb, 2.4);
  key.position.set(126, 260, 108);
  key.target.position.set(62, 40, 0);
  key.castShadow = true;
  key.shadow.mapSize.set(2048, 2048);
  Object.assign(key.shadow.camera,{ left:-132, right:132, top:130, bottom:-130, near:15, far:485 });
  key.shadow.normalBias = 0.26;
  key.shadow.bias = -0.0002;
  scene.add(key, key.target);
  const coolFill = new THREE.DirectionalLight(0xcbd9ef, 1.8);
  coolFill.position.set(-60, 130, -140);
  scene.add(coolFill);

  const rimLight=new THREE.DirectionalLight(0xe4edff,1.32);
  rimLight.position.set(-80,99,160);
  scene.add(rimLight);
  const camera = new THREE.PerspectiveCamera(36, 1, 1, 1800);
  orbit = new OrbitControls(camera, canvas);
  orbit.autoRotateSpeed = 0.8;
  orbit.enablePan = false;
  orbit.minDistance = 95;
  orbit.maxDistance = 1700;
  orbit.maxPolarAngle = Math.PI * 0.93;
  orbit.addEventListener('change', () => { needsRender = true; });

  const center = new THREE.Vector3(70, 64, 0);
  const directions = {
    cutaway: new THREE.Vector3(0.09, 0.25, -1).normalize(),
    gear: new THREE.Vector3(0.57, 0.42, -0.92).normalize(),
    pulley: new THREE.Vector3(0.49, 0.36, 0.90).normalize(),
    exploded: new THREE.Vector3(0.66, 0.59, -1).normalize(),
    cam: new THREE.Vector3(.06,.27,-1).normalize(),
    item: new THREE.Vector3(.53,.46,-1).normalize(),
    keeper: new THREE.Vector3(.31,.32,.94).normalize(),
    valve: new THREE.Vector3(0.58, 0.28, 0.82).normalize(),
  };
  const select=document.querySelector('#piece'),measure=document.querySelector('#measure');
  const rate=document.querySelector('#rate');
  for(const p of parts)select.add(new Option(p.userData.partId.slice(0,2)+'  '+p.userData.label,p.userData.partId));
  let preset='gear',single=null;
  select.onchange=()=>{setView(select.value?'item':'gear')};
  document.querySelector('#peak').onclick=()=>{setPlaying(false);setView('valve');setAngle(263.5*Math.PI/180)};
  document.querySelector('#index').onclick=()=>{setPlaying(false);setView('cam');setAngle(0)};

  function distanceForAspect() {
    return Math.max(340, 335 / camera.aspect);
  }
  let spread = 0;
  function setView(view, animate = false) {
    const fromPosition = camera.position.clone();
    const fromTarget = orbit.target.clone();
    orbit.autoRotate = false;
    preset = view;
    for (const button of views) button.setAttribute('aria-pressed', String(button.dataset.view === view));
    if (view === null) return;
    if(view!=='item')select.value='';
    single=parts.find(p=>p.userData.partId===select.value);
    floor.visible=!single&&view!=='exploded';
    orbit.minDistance=single?6:64;
    for(const p of parts)p.visible=single?p===single:view!=='cam'||!['07','06','08','17'].includes(p.userData.partId.slice(0,2));
    if(view==='keeper') for (const p of parts)p.visible=['20','21','22','23','30','31','32'].includes(p.userData.partId.slice(0,2));
    const cutaway = view === 'cutaway';
    exploded = view === 'exploded';
    if (!animate) spread = exploded ? 1 : 0;
    if (exploded||single) setPlaying(false);
    setAngle(exploded ? 0 : angle);
    slider.disabled=!!single||exploded;
    spinButton.disabled=!!single||exploded;
    for (const {surface,original,sectionMaterial} of sectionMeshes) surface.material = cutaway ? sectionMaterial : original;
    if(cutaway)for (const part of sectionHidden) part.visible=false;
    const sphere=single?new THREE.Box3().setFromObject(single,true).getBoundingSphere(new THREE.Sphere()):null;
    const target = view==='keeper'?new THREE.Vector3(145,53,-2):single?sphere.center:view==='cam'?new THREE.Vector3(74,51,-26):view==='cutaway'?new THREE.Vector3(75,57,0):view === 'valve' ? new THREE.Vector3(145, 54, 0) : exploded ? new THREE.Vector3(85,85,3) : center;
    const distance = view==='keeper'?Math.max(83,105/camera.aspect):single?3.72*sphere.radius/Math.min(1,camera.aspect):view==='cam'?Math.max(129,186/camera.aspect):view==='cutaway'?Math.max(202,283/camera.aspect):view === 'valve' ? Math.max(94, 100/camera.aspect) : exploded ? Math.max(465,465/camera.aspect) : distanceForAspect();
    orbit.maxPolarAngle=(single||exploded)?.94*Math.PI:.499*Math.PI;
    orbit.target.copy(target);
    camera.position.copy(target).addScaledVector(directions[view], distance);
    if (animate) {
      transition = { fromPosition, fromTarget, toPosition: camera.position.clone(), toTarget: target.clone(), fromSpread: spread, toSpread: exploded ? 1 : 0, elapsed: 0 };
      camera.position.copy(fromPosition);
      orbit.target.copy(fromTarget);
    }
    orbit.update();
    needsRender = true;
  }
  function resize() {
    const {clientWidth,clientHeight} = viewport;
    if (!clientWidth || !clientHeight) return;
    camera.aspect = clientWidth / clientHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(clientWidth, clientHeight, false);
    if (preset && !orbit.autoRotate && !transition && !(exploded && spread < 1)) setView(preset);
    needsRender = true;
  }
  new ResizeObserver(resize).observe(viewport);
  for (const button of views) button.addEventListener('click',()=>setView(button.dataset.view));
  orbit.addEventListener('start', () => { preset = null; });

  function setAngle(value) {
    angle = value;
    const pose = motion(angle, mechanics);
    for (const part of parts) {
      part.position.fromArray(part.userData.base);
      updatePart(part,pose);
      if (spread) part.position.addScaledVector(explodeOffset.fromArray(part.userData.explode), spread);
    }
    const degrees = (Math.round(angle * 180 / Math.PI) % 720 + 720) % 720;
    slider.value = String(degrees);
    measure.textContent=single?single.userData.partId.slice(0,2)+' / '+single.userData.size.map(a=>a.toFixed(1)).join(' × ')+' mm (print)':exploded?'31 printed components': 'Piston '+((pose.pistonPoint[0]-39-Math.sqrt(33.5**2-9))*modelScale).toFixed(1)+' mm   /   Valve lift '+Math.abs(pose.exhaustOffset*modelScale).toFixed(2)+' mm';
    angleLabel.value = `${degrees}°`;
    needsRender = true;
  }
  function setPlaying(value) {
    playing = value;
    spinButton.textContent = value ? 'Pause' : 'Spin engine';
    spinButton.setAttribute('aria-pressed', String(value));
  }
  spinButton.addEventListener('click', () => setPlaying(!playing));
  slider.addEventListener('input', () => {
    const marked = Number(slider.value) * Math.PI / 180;
    const nearest = Math.round((angle - marked) / cycle);
    setPlaying(false);
    setAngle(marked + nearest * cycle);
  });

  canvas.addEventListener('keydown', event => {
    const direction = {
      ArrowLeft:[-0.10,0], ArrowRight:[0.10,0], ArrowUp:[0,-0.09], ArrowDown:[0,0.09],
    }[event.key];
    const zoom = event.key === '+' || event.key === '=' ? 0.88 : event.key === '-' ? 1.14 : null;
    if (event.code === 'Space' && !exploded && !single) {
      event.preventDefault();
      setPlaying(!playing);
    } else if (direction || zoom) {
      event.preventDefault();
      setView(null);
      const offset = new THREE.Spherical().setFromVector3(camera.position.clone().sub(orbit.target));
      if (direction) {
        offset.theta += direction[0];
        offset.phi = THREE.MathUtils.clamp(offset.phi + direction[1], 0.08, orbit.maxPolarAngle);
      }
      if (zoom) offset.radius = THREE.MathUtils.clamp(offset.radius * zoom, orbit.minDistance, orbit.maxDistance);
      camera.position.copy(orbit.target).add(new THREE.Vector3().setFromSpherical(offset));
      orbit.update();
    }
  });
  canvas.addEventListener('wheel', () => setView(null), { passive: true });

  const explodeOffset = new THREE.Vector3();
  const tourViews = ['cutaway', 'exploded', 'gear'];
  const catalogTransitionMs = 120;
  let nextTourView = 0;
  let viewTime = 0;
  let previousTime;
  document.addEventListener('visibilitychange', () => { previousTime = undefined; });
  function tick(now) {
    const elapsed = previousTime === undefined || document.hidden ? 0 : now - previousTime;
    const inCatalogTour = window.frameElement?.hasAttribute('data-catalog-tour');
    const holdMs = inCatalogTour ? catalogPreviewMs - catalogTransitionMs : viewHoldMs;
    if (touring && !transition) {
      viewTime += elapsed;
      if (viewTime >= holdMs) {
        setView(tourViews[nextTourView], true);
        nextTourView = (nextTourView + 1) % tourViews.length;
        viewTime = 0;
      }
    }
    if (transition) {
      transition.elapsed += elapsed;
      const progress = Math.min(1, transition.elapsed / (inCatalogTour ? catalogTransitionMs : viewTransitionMs));
      const blend = progress * progress * (3 - 2 * progress);
      orbit.target.lerpVectors(transition.fromTarget, transition.toTarget, blend);
      camera.position.lerpVectors(transition.fromPosition, transition.toPosition, blend);
      orbit.update();
      if (transition.fromSpread !== transition.toSpread) {
        spread = THREE.MathUtils.lerp(transition.fromSpread, transition.toSpread, blend);
        setAngle(0);
      }
      if (progress === 1) {
        transition = null;
        if (preset === 'gear') {
          orbit.autoRotate = true;
          setPlaying(true);
          window.frameElement?.dispatchEvent(new Event('engine-cycle-complete'));
        }
      }
    }
    if (playing && elapsed) {
      const frameTime = Math.min(50, elapsed);
      setAngle(angle + frameTime * tau * Number(rate.value) / 5000);
      if (orbit.autoRotate) orbit.update(frameTime / 1000);
    }
    previousTime = now;
    if (needsRender) {
      renderer.render(scene, camera);
      needsRender = false;
    }
    requestAnimationFrame(tick);
  }
  resize();
  setView('gear');
  setAngle(0);
  for (const control of [spinButton,slider,...views]) control.disabled = false;
  status.hidden = true;
  if (touring) {
    orbit.autoRotate = true;
    setPlaying(true);
  } else {
    window.frameElement?.dispatchEvent(new Event('engine-static'));
  }
  requestAnimationFrame(tick);
}
start().catch(error => {
  console.error(error);
  status.textContent = 'The 3D model could not open. Try Chrome or Edge with graphics acceleration enabled.';
  window.frameElement?.dispatchEvent(new Event('engine-static'));
});


