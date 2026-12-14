<script>
  import { afterUpdate, onDestroy, onMount } from "svelte";
  import { canvasEventToDxfPoint, findHeadGasketHitTarget, getDxfPreviewTransform, renderPreview } from "../preview/renderer.js";
  import { MeshPreviewRenderer } from "../preview/webgl-renderer.js";

  export let mesh = null;
  export let view;
  export let context;
  export let projectKey;
  export let labelSpec = null;
  export let wrapSelection = null;
  export let onViewChange = () => {};
  export let onZoomChange = () => {};
  export let onHeadGasketDelete = () => {};

  let canvas;
  let renderQueued = false;
  let dragging = false;
  let dragMoved = false;
  let lastX = 0;
  let lastY = 0;
  let localView = view;
  let lastParentView = view;
  let webglRenderer = null;
  let webglCanvas = null;
  let wrapTexture = null;
  let wrapRequest = 0;
  let highlightedOpening = null;
  let selectingByKeyboard = false;
  const drawingPointers = new Map();
  let drawingGesture;
  $: if (!mesh?.hitTargets?.includes(highlightedOpening)) highlightedOpening = null;

  $: previewMode = mesh?.kind === "dxf" ? "dxf" : "mesh";
  $: canShowWrap = Boolean(mesh?.derived?.miady && ["assembly", "body"].includes(mesh.derived.part));
  $: updateWrap(canShowWrap ? labelSpec : null, wrapSelection);
  $: showMeshOutline = !["lineshaftHanger", "speedReductionBracket"].includes(projectKey);
  $: if (!dragging && view !== lastParentView) {
    localView = view;
    lastParentView = view;
  }

  function requestRender() {
    if (renderQueued || !canvas) return;
    renderQueued = true;
    requestAnimationFrame(() => {
      renderQueued = false;
      drawPreview();
    });
  }

  function observePreviewSize(element) {
    if (!window.ResizeObserver) return;
    const observer = new ResizeObserver(requestRender);
    observer.observe(element);
    return { destroy: () => observer.disconnect() };
  }

  async function updateWrap(spec, selection) {
    const request = ++wrapRequest;
    wrapTexture = null;
    requestRender();
    if (!spec || !selection) return;

    try {
      const { makeWrapTexture } = await import("../wrap-label-preview.js");
      const result = await makeWrapTexture(spec, selection);
      if (request !== wrapRequest) return;
      wrapTexture = result;
      requestRender();
    } catch (error) {
      if (request === wrapRequest) console.error("Unable to display the paper wrap.", error);
    }
  }

  function drawPreview() {
    if (!canvas) return;

    if (previewMode === "dxf") {
      disposeWebglRenderer();
      renderPreview(canvas, mesh, view, { ...context, highlightedOpening });
      return;
    }

    if (!webglRenderer || webglCanvas !== canvas) {
      disposeWebglRenderer();
      webglRenderer = new MeshPreviewRenderer(canvas, { showOutline: showMeshOutline });
      webglCanvas = canvas;
    }

    webglRenderer.setOptions({ showOutline: showMeshOutline });
    webglRenderer.setMesh(mesh);
    webglRenderer.setWrapLabel(wrapTexture);
    webglRenderer.render(localView || view);
  }

  function disposeWebglRenderer() {
    webglRenderer?.dispose();
    webglRenderer = null;
    webglCanvas = null;
  }

  function drawingContact() {
    const [a, b = a] = drawingPointers.values();
    return {
      clientX: (a.clientX + b.clientX) / 2,
      clientY: (a.clientY + b.clientY) / 2,
      span: Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY),
    };
  }

  function beginDrawingGesture() {
    const contact = drawingContact();
    drawingGesture = {
      contact, zoom: view.zoom, mesh,
      anchor: canvasEventToDxfPoint(canvas, mesh, view, contact),
    };
  }

  function moveDrawingGesture(event) {
    drawingPointers.set(event.pointerId, event);
    const start = drawingGesture;
    if (!start?.anchor || start.mesh !== mesh) return;
    const contact = drawingContact();
    if (!dragMoved && Math.hypot(contact.clientX - start.contact.clientX, contact.clientY - start.contact.clientY) < 5) return;
    dragMoved = true;
    highlightedOpening = null;
    const zoom = start.contact.span > 0
      ? Math.min(5.5, Math.max(0.35, start.zoom * contact.span / start.contact.span))
      : start.zoom;
    const centered = { ...view, zoom, panX: 0, panY: 0 };
    const { scale, offsetX, offsetY, panLimitX, panLimitY } = getDxfPreviewTransform(canvas, mesh, centered);
    const rect = canvas.getBoundingClientRect();
    const x = (contact.clientX - rect.left) * canvas.width / rect.width;
    const y = (contact.clientY - rect.top) * canvas.height / rect.height;
    const boundedPan = (delta, limit) => limit ? Math.max(-1, Math.min(1, delta / limit)) : 0;
    onViewChange({
      ...centered,
      panX: boundedPan(x - offsetX - start.anchor.x * scale, panLimitX),
      panY: boundedPan(y - offsetY + start.anchor.y * scale, panLimitY),
    });
  }

  function handlePointerDown(event) {
    if (previewMode === "dxf") {
      if (event.button !== 0 || drawingPointers.size >= 2) return;
      dragMoved = drawingPointers.size > 0;
      drawingPointers.set(event.pointerId, event);
      canvas.setPointerCapture(event.pointerId);
      beginDrawingGesture();
      return;
    }
    dragMoved = false;
    if (previewMode !== "mesh") return;
    event.preventDefault();
    dragging = true;
    localView = view;
    lastX = event.clientX;
    lastY = event.clientY;
    canvas.setPointerCapture(event.pointerId);
  }

  function handlePointerMove(event) {
    if (drawingPointers.has(event.pointerId)) {
      moveDrawingGesture(event);
      return;
    }
    if (projectKey === "headGasket") {
      selectingByKeyboard = false;
      highlightedOpening = openingAt(event);
    }
    if (!dragging) return;
    event.preventDefault();
    const dx = event.clientX - lastX;
    const dy = event.clientY - lastY;
    if (Math.hypot(dx, dy) > 3) dragMoved = true;
    lastX = event.clientX;
    lastY = event.clientY;

    localView = {
      ...localView,
      rotZ: localView.rotZ + dx * 0.01,
      rotX: localView.rotX + dy * 0.008,
    };
    requestRender();
  }

  function handlePointerUp(event) {
    if (drawingPointers.delete(event.pointerId)) {
      if (!dragMoved && projectKey === "headGasket" && drawingGesture?.mesh === mesh &&
          Math.hypot(event.clientX - drawingGesture.contact.clientX, event.clientY - drawingGesture.contact.clientY) < 5) {
        removeOpeningAt(event);
      }
      if (drawingPointers.size) beginDrawingGesture();
      else drawingGesture = null;
      return;
    }
    if (!dragging) return;
    event.preventDefault();
    dragging = false;
    if (canvas.hasPointerCapture(event.pointerId)) {
      canvas.releasePointerCapture(event.pointerId);
    }
    if (dragMoved) {
      onViewChange(localView);
    }
  }

  function handlePointerCancel(event) {
    if (drawingPointers.has(event.pointerId)) {
      dragMoved = true;
      handlePointerUp(event);
      return;
    }
    if (canvas?.hasPointerCapture(event.pointerId)) {
      canvas.releasePointerCapture(event.pointerId);
    }
    dragging = false;
  }

  function removeOpeningAt(event) {
    const target = openingAt(event);
    if (target) onHeadGasketDelete(target);
  }

  function openingAt(event) {
    const point = canvasEventToDxfPoint(canvas, mesh, view, event);
    return point ? findHeadGasketHitTarget(mesh, point) : null;
  }

  function handleOpeningKey(event) {
    const targets = mesh?.hitTargets;
    if (projectKey !== "headGasket" || !targets?.length) return;
    if (event.key === "ArrowRight" || event.key === "ArrowLeft") {
      event.preventDefault();
      const index = targets.indexOf(highlightedOpening);
      selectingByKeyboard = true;
      const next = event.key === "ArrowRight" ? index + 1 : (index < 0 ? targets.length : index) - 1;
      highlightedOpening = targets[(next + targets.length) % targets.length];
    } else if (event.key === "Enter" && highlightedOpening && !event.repeat) {
      event.preventDefault();
      onHeadGasketDelete(highlightedOpening);
    }
  }

  function isMobilePreviewLayout() {
    return window.matchMedia("(max-width: 900px)").matches;
  }

  function handleWheel(event) {
    if (isMobilePreviewLayout()) return;
    event.preventDefault();
    const nextZoom = Math.min(5.5, Math.max(0.35, view.zoom * Math.exp(-event.deltaY * 0.0012)));
    if (previewMode === "mesh") {
      localView = {
        ...localView,
        zoom: nextZoom,
      };
      requestRender();
    }
    onZoomChange(nextZoom);
  }

  onMount(() => {
    window.addEventListener("resize", requestRender);
    requestRender();
  });

  afterUpdate(requestRender);

  onDestroy(() => {
    wrapRequest++;
    window.removeEventListener("resize", requestRender);
    disposeWebglRenderer();
  });
</script>

{#key previewMode}
  <canvas
    id="previewCanvas"
    bind:this={canvas}
    use:observePreviewSize
    aria-label={projectKey === "headGasket" ? "Head gasket drawing. Use the left and right arrow keys to select an opening, then Enter to remove it." : wrapTexture ? "Model preview with paper wrap label" : "Model preview"}
    aria-describedby={projectKey === "headGasket" ? "gasket-edit-hint" : undefined}
    tabindex={projectKey === "headGasket" ? 0 : undefined}
    on:keydown={handleOpeningKey}
    on:pointerleave={() => highlightedOpening = null}
    on:blur={() => highlightedOpening = null}
    on:pointerdown={handlePointerDown}
    on:pointermove={handlePointerMove}
    on:pointerup={handlePointerUp}
    on:pointercancel={handlePointerCancel}
    on:lostpointercapture={(event) => { if (drawingPointers.has(event.pointerId)) handlePointerCancel(event); }}
    on:wheel={handleWheel}
    on:webglcontextrestored={requestRender}
    class:mesh-preview={previewMode === "mesh"}
    class:drawing-preview={previewMode === "dxf"}
    class:gasket-opening={!!highlightedOpening}
  ></canvas>
{/key}
{#if projectKey === "headGasket"}
  <span class="sr-only" role="status">{selectingByKeyboard && highlightedOpening ? `${highlightedOpening.type === "bolt" ? "Bolt hole" : "Water jacket port"} ${highlightedOpening.index + 1} selected` : ""}</span>
{/if}
