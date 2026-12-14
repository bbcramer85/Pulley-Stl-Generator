import * as THREE from "three";

const MAX_PIXEL_RATIO = 1.6;
const MODEL_PADDING = 1.18;
const MM_PER_INCH = 25.4;
const MODEL_COLOR = 0x8ec0a9;

export class MeshPreviewRenderer {
  constructor(canvas, options = {}) {
    this.canvas = canvas;
    this.showOutline = options.showOutline ?? true;
    this.renderer = new THREE.WebGLRenderer({
      canvas,
      alpha: true,
      antialias: true,
      powerPreference: "high-performance",
    });
    this.renderer.setClearColor(0x000000, 0);
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, MAX_PIXEL_RATIO));

    this.scene = new THREE.Scene();
    this.camera = new THREE.OrthographicCamera(-1, 1, 1, -1, -10000, 10000);
    this.raycaster = new THREE.Raycaster();
    this.group = new THREE.Group();
    this.scene.add(this.group);

    this.meshObject = null;
    this.outlineObject = null;
    this.guideObject = null;
    this.wrapObject = null;
    this.wrapLabel = null;
    this.geometry = null;
    this.edgeGeometry = null;
    this.guideGeometry = null;
    this.halfSize = null;
    this.viewportSize = new THREE.Vector2();
    this.modelCenter = new THREE.Vector3();

    this.material = new THREE.MeshStandardMaterial({
      color: MODEL_COLOR,
      roughness: 0.72,
      metalness: 0.08,
      flatShading: true,
      side: THREE.DoubleSide,
    });
    this.translucentMaterial = new THREE.MeshStandardMaterial({
      roughness: 0.8,
      vertexColors: true,
      transparent: true,
      opacity: 0.38,
      depthWrite: false,
    });
    this.outlineMaterial = new THREE.LineBasicMaterial({
      color: 0x315f58,
      transparent: true,
      opacity: 0.42,
      depthTest: true,
    });
    this.guideMaterial = new THREE.LineBasicMaterial({
      color: 0x0c5f58,
      transparent: true,
      opacity: 0.62,
      depthTest: false,
    });

    this.scene.add(new THREE.HemisphereLight(0xf7fffb, 0x7d8a86, 1.35));
    const keyLight = new THREE.DirectionalLight(0xffffff, 1.9);
    keyLight.position.set(-2.7, -3.2, 5.6);
    this.scene.add(keyLight);
    const rimLight = new THREE.DirectionalLight(0xf4d49a, 0.62);
    rimLight.position.set(3.4, 2.2, 2.7);
    this.scene.add(rimLight);
  }

  setOptions(options = {}) {
    const nextShowOutline = options.showOutline ?? true;
    if (nextShowOutline === this.showOutline) return;

    this.showOutline = nextShowOutline;
    if (this.geometry) {
      this.updateOutlineObject();
    }
  }

  setMesh(mesh) {
    if (this.mesh === mesh) return;
    this.mesh = mesh;
    this.disposeMeshObjects();

    if (!mesh?.triangles?.length) return;

    const meshGeometry = geometryFromMesh(mesh);
    this.geometry = meshGeometry.geometry;
    const tinted = this.geometry.hasAttribute("color");
    if (this.material.vertexColors !== tinted) {
      this.material.vertexColors = tinted;
      this.material.color.setHex(tinted ? 0xffffff : MODEL_COLOR);
      this.material.needsUpdate = true;
    }
    this.modelCenter = meshGeometry.center;
    this.geometry.computeBoundingBox();

    const combinedBox = this.geometry.boundingBox.clone();
    this.guideGeometry = guideGeometryFromMesh(mesh, this.modelCenter);
    if (this.guideGeometry) {
      this.guideGeometry.computeBoundingBox();
      combinedBox.union(this.guideGeometry.boundingBox);
    }

    this.halfSize = combinedBox.max.clone().max(combinedBox.min.clone().negate());
    this.geometry.computeBoundingSphere();
    const sphere = this.geometry.boundingSphere;
    this.fitRadius = sphere.radius + sphere.center.length();
    if (this.guideGeometry) {
      this.guideGeometry.computeBoundingSphere();
      const guides = this.guideGeometry.boundingSphere;
      this.fitRadius = Math.max(this.fitRadius, guides.radius + guides.center.length());
    }

    const materials = mesh.translucentParts ? [this.material, this.translucentMaterial] : this.material;
    this.meshObject = new THREE.Mesh(this.geometry, materials);
    this.group.add(this.meshObject);

    this.updateOutlineObject();

    if (this.guideGeometry) {
      this.guideObject = new THREE.LineSegments(this.guideGeometry, this.guideMaterial);
      this.guideObject.renderOrder = 10;
      this.group.add(this.guideObject);
    }
  }

  partAt(clientX, clientY) {
    if (!this.meshObject || !this.mesh.previewColors) return null;
    const rect = this.canvas.getBoundingClientRect();
    if (!rect.width || !rect.height) return null;
    this.raycaster.setFromCamera({
      x: 2 * (clientX - rect.left) / rect.width - 1,
      y: 1 - 2 * (clientY - rect.top) / rect.height,
    }, this.camera);
    const [hit] = this.raycaster.intersectObject(this.meshObject, false);
    if (!hit) return null;

    // The combined mesh stores the triangles in previewParts order. Only the
    // nearest face can be picked, so the case and clips block hardware behind them.
    let end = 0;
    for (const [part, triangles] of Object.entries(this.mesh.previewParts)) {
      end += triangles.length;
      if (hit.faceIndex < end) return part;
    }
    return null;
  }

  updateOutlineObject() {
    if (this.outlineObject) this.group.remove(this.outlineObject);
    this.edgeGeometry?.dispose();
    this.outlineObject = null;
    this.edgeGeometry = null;

    if (!this.showOutline || !this.geometry) return;

    this.edgeGeometry = new THREE.EdgesGeometry(this.geometry, 34);
    this.outlineObject = new THREE.LineSegments(this.edgeGeometry, this.outlineMaterial);
    this.group.add(this.outlineObject);
  }

  setWrapLabel(label) {
    if (this.wrapLabel === label) return;
    this.disposeWrapLabel();
    if (!label || !this.meshObject) return;

    const { canvas, spec } = label;
    const radius = ((spec.width - spec.seamOverlap) / (2 * Math.PI) + 0.12) / MM_PER_INCH;
    const height = spec.height / MM_PER_INCH;
    // The paper seam is opposite the side switch, or at the back of the case.
    const seam = spec.switchCutout ? 1.5 * Math.PI : Math.PI;
    const cutaway = this.mesh.derived?.part === "cutaway";
    const start = cutaway ? 1.5 * Math.PI : seam;
    const geometry = new THREE.CylinderGeometry(radius, radius, height, cutaway ? 144 : 288, 1, true, start, cutaway ? Math.PI : 2 * Math.PI);
    if (cutaway) {
      const uv = geometry.getAttribute("uv");
      const startU = (start - seam) / (2 * Math.PI);
      for (let i = 0; i < uv.count; i++) uv.setX(i, startU + uv.getX(i) / 2);
    }
    geometry.rotateX(Math.PI / 2);
    const texture = new THREE.CanvasTexture(canvas);
    texture.colorSpace = THREE.SRGBColorSpace;
    texture.anisotropy = Math.min(4, this.renderer.capabilities.getMaxAnisotropy());
    const material = new THREE.MeshStandardMaterial({
      map: texture,
      roughness: 1,
      alphaTest: 0.5,
    });
    this.wrapObject = new THREE.Mesh(geometry, material);
    this.wrapObject.position.copy(this.modelCenter).negate();
    this.wrapObject.position.z += spec.bottom / MM_PER_INCH + height / 2;
    this.group.add(this.wrapObject);
    this.wrapLabel = label;
  }

  disposeWrapLabel() {
    if (!this.wrapObject) return;
    this.group.remove(this.wrapObject);
    this.wrapObject.geometry.dispose();
    this.wrapObject.material.map.dispose();
    this.wrapObject.material.dispose();
    this.wrapObject = null;
    this.wrapLabel = null;
  }

  render(view) {
    if (!this.meshObject || !this.halfSize) {
      this.renderer.clear();
      return;
    }

    this.resize();
    this.group.rotation.set(view.rotX, 0, view.rotZ);
    this.updateCamera(view.zoom);
    this.renderer.render(this.scene, this.camera);
  }

  resize() {
    const rect = this.canvas.getBoundingClientRect();
    const width = Math.max(1, Math.floor(rect.width));
    const height = Math.max(1, Math.floor(rect.height));
    const targetPixelRatio = Math.min(window.devicePixelRatio || 1, MAX_PIXEL_RATIO);
    if (this.renderer.getPixelRatio() !== targetPixelRatio) {
      this.renderer.setPixelRatio(targetPixelRatio);
    }
    const size = this.renderer.getSize(this.viewportSize);
    if (size.x !== width || size.y !== height) {
      this.renderer.setSize(width, height, false);
    }
  }

  updateCamera(zoom = 1) {
    const size = this.renderer.getSize(this.viewportSize);
    const aspect = size.x / Math.max(1, size.y);
    const { x, y, z } = this.halfSize;
    this.group.updateMatrix();
    const orientation = this.group.matrix.elements;
    // Fit the rotated bounds on both axes so a narrow viewport cannot clip the model.
    const width = Math.abs(orientation[0]) * x + Math.abs(orientation[4]) * y + Math.abs(orientation[8]) * z;
    const height = Math.abs(orientation[1]) * x + Math.abs(orientation[5]) * y + Math.abs(orientation[9]) * z;
    // A circular part fits its sphere more closely than the corners of its rotated box.
    const fitHeight = Math.max(Math.min(width, this.fitRadius) / aspect, Math.min(height, this.fitRadius));
    const vertical = Math.max(0.05, fitHeight) * MODEL_PADDING / Math.max(0.2, zoom);
    const horizontal = vertical * aspect;
    const radius = Math.max(0.05, this.halfSize.length());

    this.camera.left = -horizontal;
    this.camera.right = horizontal;
    this.camera.top = vertical;
    this.camera.bottom = -vertical;
    this.camera.near = radius;
    this.camera.far = radius * 5.4;
    this.camera.position.set(0, 0, radius * 3.2);
    this.camera.lookAt(0, 0, 0);
    this.camera.updateProjectionMatrix();
  }

  disposeMeshObjects() {
    this.disposeWrapLabel();
    if (this.meshObject) this.group.remove(this.meshObject);
    if (this.outlineObject) this.group.remove(this.outlineObject);
    if (this.guideObject) this.group.remove(this.guideObject);
    this.geometry?.dispose();
    this.edgeGeometry?.dispose();
    this.guideGeometry?.dispose();
    this.meshObject = null;
    this.outlineObject = null;
    this.guideObject = null;
    this.geometry = null;
    this.edgeGeometry = null;
    this.guideGeometry = null;
    this.halfSize = null;
    this.modelCenter = new THREE.Vector3();
  }

  dispose() {
    this.disposeMeshObjects();
    this.material.dispose();
    this.translucentMaterial.dispose();
    this.outlineMaterial.dispose();
    this.guideMaterial.dispose();
    this.renderer.dispose();
  }
}

function geometryFromMesh(mesh) {
  const positions = new Float32Array(mesh.triangles.length * 9);
  const normals = new Float32Array(mesh.triangles.length * 9);
  let offset = 0;

  mesh.triangles.forEach((triangle) => {
    [triangle.a, triangle.b, triangle.c].forEach((point) => {
      positions[offset] = point[0];
      positions[offset + 1] = point[1];
      positions[offset + 2] = point[2];
      normals[offset] = triangle.normal[0];
      normals[offset + 1] = triangle.normal[1];
      normals[offset + 2] = triangle.normal[2];
      offset += 3;
    });
  });

  const geometry = new THREE.BufferGeometry();
  const positionAttribute = new THREE.BufferAttribute(positions, 3);
  geometry.setAttribute("position", positionAttribute);
  geometry.setAttribute("normal", new THREE.BufferAttribute(normals, 3));
  if (mesh.previewColors) {
    const colors = new Float32Array(positions.length);
    let index = 0;
    for (const [part, triangles] of Object.entries(mesh.previewParts)) {
      if (mesh.translucentParts) {
        const material = mesh.translucentParts.includes(part) ? 1 : 0;
        const previous = geometry.groups.at(-1);
        if (previous?.materialIndex === material) previous.count += triangles.length * 3;
        else geometry.addGroup(index / 3, triangles.length * 3, material);
      }
      const color = new THREE.Color(mesh.previewColors[part] ?? MODEL_COLOR);
      for (let i = 0; i < triangles.length * 3; i++, index += 3) color.toArray(colors, index);
    }
    geometry.setAttribute("color", new THREE.BufferAttribute(colors, 3));
  }
  geometry.computeBoundingBox();
  const center = new THREE.Vector3();
  geometry.boundingBox.getCenter(center);
  geometry.translate(-center.x, -center.y, -center.z);
  return { geometry, center };
}

function guideGeometryFromMesh(mesh, center) {
  const guides = mesh?.previewGuides || [];
  if (!guides.length) return null;

  const points = [];

  guides.forEach((guide) => {
    if (guide.type !== "circle" || !Array.isArray(guide.center) || !Number.isFinite(guide.radius)) return;
    const dashCount = Math.max(24, Math.round(guide.segments || 96));
    const dashArc = (Math.PI * 2 * 0.46) / dashCount;
    const [cx, cy, cz] = guide.center;

    for (let i = 0; i < dashCount; i += 1) {
      const t0 = (i / dashCount) * Math.PI * 2;
      const t1 = t0 + dashArc;
      points.push(
        cx + Math.cos(t0) * guide.radius - center.x,
        cy + Math.sin(t0) * guide.radius - center.y,
        cz - center.z,
        cx + Math.cos(t1) * guide.radius - center.x,
        cy + Math.sin(t1) * guide.radius - center.y,
        cz - center.z,
      );
    }
  });

  if (!points.length) return null;

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.BufferAttribute(new Float32Array(points), 3));
  return geometry;
}
