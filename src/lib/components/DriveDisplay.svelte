<script>
  import { fineSteps } from "../workshop.js";
  import { onDestroy } from "svelte";
  import { platformPlan, moveReduction, maxOffset, maxSpacing } from "../preview/drive-layout.js";
  import DriveExport from "./DriveExport.svelte";

  export let active;
  export let tourReady = null;
  export let mode;
  export let axleGears = false;
  export let calc;
  export let n1;
  export let engineSliderMax;
  export let mixerStatus;
  export let layers;
  export let toggleLayer;
  export let updateBelt;
  export let updateStraight;
  export let applyLayout = null;

  let diagram = false;
  let arranging = false;
  let handles = [];
  let drag = null;
  let draft = null;
  let pending;
  let picked = "";
  let unavailable = false;
  let paused = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  let selected = "";
  let scene;
  let editor;
  const fmt = (n, digits = 1) => Number.isFinite(n) ? n.toFixed(digits) : "—";
  $: tractor = mode === "tractor";
  $: useModel = (tourReady || (active && !diagram)) && !unavailable;
  $: layout = useModel && !tourReady && arranging && calc.orderedStages.length > 0;
  $: if (tourReady && unavailable) tourReady(mode);
  $: stages = draft ? calc.train.map(s => ({...s,...draft[s.id]})) : calc.train;
  $: direction = calc.finalDirection < 0 ? "Forward" : "Reverse";
  $: plan = platformPlan(stages, tractor, calc.wheelDiaIn);
  $: model = {
    stages, tractor, wheelDiaIn: calc.wheelDiaIn, layout, dragging: Boolean(drag),
    engineSpeed: calc.inputRpm, selected, paused: tourReady ? window.matchMedia("(prefers-reduced-motion: reduce)").matches : paused,
  };
  $: if (scene) scene.update(model);

  function startMove(event, handle) {
    if (!event.isPrimary || event.button !== 0) return;
    picked = handle.id;
    drag = { ...handle, plan, x:event.clientX, y:event.clientY, pointer:event.pointerId };
    event.currentTarget.setPointerCapture(event.pointerId);
  }
  function move(event) {
    if (drag?.pointer !== event.pointerId) return;
    cancelAnimationFrame(pending);
    pending = requestAnimationFrame(() => {
      draft = moveReduction(drag.plan, drag.index,
        (event.clientX-drag.x)/drag.scaleX, (event.clientY-drag.y)/drag.scaleZ);
    });
  }
  function finishMove(event) {
    if (drag?.pointer !== event.pointerId) return;
    cancelAnimationFrame(pending);
    if (event.type === "pointerup" && (event.clientX !== drag.x || event.clientY !== drag.y)) {
      applyLayout(moveReduction(drag.plan,drag.index,
        (event.clientX-drag.x)/drag.scaleX,(event.clientY-drag.y)/drag.scaleZ));
    }
    drag = draft = null;
  }
  function nudge(event, handle) {
    const delta = {ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowUp:[0,-1],ArrowDown:[0,1]}[event.key];
    if (!delta) return;
    event.preventDefault();
    const step = event.shiftKey ? 1 : .125;
    applyLayout(moveReduction(plan,handle.index,delta[0]*step,delta[1]*step));
  }
  function setDistance(event, row, key) {
    const input = event.currentTarget;
    const value = input.valueAsNumber;
    input.value = row[key];
    if (Number.isFinite(value)) {
      const bounded = Math.max(Number(input.min), Math.min(Number(input.max), value));
      applyLayout({[row.id]:{[key]:bounded}});
    }
  }
  onDestroy(() => cancelAnimationFrame(pending));

  function selectWheel(key) {
    const input = editor.querySelector('[data-wheel="' + key + '"]');
    input?.focus();
    input?.select();
  }

  function mountModel(canvas) {
    let disposed = false;
    import("../preview/drive-scene.js").then(({ driveScene }) => {
      if (disposed) return;
      scene = driveScene(canvas, selectWheel, () => unavailable = true, points => handles = points,
        () => tourReady?.(mode));
    }).catch(() => { if (!disposed) unavailable = true; });
    return { destroy() {
      disposed = true;
      cancelAnimationFrame(pending);
      drag = draft = null;
      handles = [];
      scene?.dispose();
      scene = undefined;
    } };
  }

  function edit(stage, side, value) {
    const change = stage.type === "belt" ? updateBelt : updateStraight;
    change(stage.sourceIndex, side, value);
  }
  function keydown(event, stage, side) {
    if (event.key === "Enter") event.currentTarget.blur();
    if (!["ArrowUp","ArrowDown"].includes(event.key)) return;
    event.preventDefault();
    const step = $fineSteps ? .01 : .125;
    const delta = event.key === "ArrowUp" ? step : -step;
    edit(stage, side, Math.max(.0001, Number((stage[side] + delta).toFixed(12))));
  }
</script>

<div class="readouts">
  <h3 class="drive-reading" class:tractor>
    <span>{tractor ? (calc.valid && calc.orderedStages.length ? direction : "Ground speed") : "Mixer speed"}</span>
    <strong>{tractor ? fmt(calc.travelMph,2) + " mph" : fmt(calc.finalRpm) + " rpm"}</strong>
  </h3>
  {#if tractor}
    <label class="axle" title="Equal gears reverse wheel rotation without changing speed">
      <input type="checkbox" checked={Boolean(tourReady) || axleGears}
        on:change={e => axleGears = e.currentTarget.checked} /> Axle gears
    </label>
  {/if}
  <div class="verdict" class:tractor class:good={calc.valid && (tractor ? calc.finalDirection < 0 : mixerStatus.tone === "sweet")}>
    {#if !calc.valid || (tractor && !(calc.wheelDiaIn > 0))}
      Check inputs
    {:else if !calc.orderedStages.length}
      No stages
    {:else if tractor}
      {fmt(calc.finalRpm)} wheel rpm
    {:else}
      {mixerStatus.label}
    {/if}
  </div>
  <label class="throttle">
    <span>Engine RPM <strong>{calc.inputRpm}</strong></span>
    <input id={tractor ? "tractorRenderEngineRpm" : "renderEngineRpm"} type="range"
      min="0" max={engineSliderMax} step="0.125" value={calc.inputRpm} on:input={e => n1 = e.currentTarget.valueAsNumber} />
  </label>
  <div class="views" role="group" aria-label="Drive view">
    <button type="button" aria-pressed={useModel && !layout} disabled={unavailable} on:click={() => diagram = arranging = false}>3D</button>
    {#if calc.orderedStages.length}
      <button type="button" aria-pressed={layout} disabled={unavailable} on:click={() => { diagram = false; arranging = true; }}>Layout</button>
    {/if}
    <button type="button" aria-pressed={!useModel} on:click={() => diagram = true}>Diagram</button>
  </div>
</div>

<div class="display">
  {#if useModel}
    <div class="model" class:layout>
      <canvas use:mountModel aria-label={tractor ? "3D tractor drive" : "3D ice cream mixer drive"}></canvas>
      {#if layout}
        <span class="edit-tip">{calc.beltStages.length ? "Drag a numbered pulley" : "Gear centers follow pitch diameters"}</span>
        <div class="handles">
          {#each handles as handle (handle.id)}
            <button type="button" aria-label={"Move belt " + handle.label} class:chosen={picked === handle.id}
              style:left={handle.left + "px"} style:top={handle.top + "px"}
              on:focus={() => picked = handle.id}
              on:pointerdown={e => startMove(e,handle)} on:pointermove={move}
              on:pointerup={finishMove} on:pointercancel={finishMove} on:keydown={e => nudge(e,handle)}>
              {handle.label}
            </button>
          {/each}
        </div>
      {:else if calc.orderedStages.length}
        <span class="edit-tip">Tap a {calc.beltStages.length ? "pulley" : "gear"} to edit</span>
      {/if}
      <div class="model-tools">
        <DriveExport {scene} {model} {plan} {mode} valid={calc.valid && (!tractor || calc.wheelDiaIn > 0)}
          result={tractor ? fmt(calc.travelMph,2) + " mph " + direction.toLowerCase() : fmt(calc.finalRpm) + " rpm"} />
        {#if layout}
          {#if calc.beltStages.length}<button type="button" on:click={() => applyLayout(null)}>Reset layout</button>{/if}
        {:else}
        <button type="button" title="Reset view" aria-label="Reset 3D view" on:click={() => scene?.reset()}>
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 4v6h6M3.5 10a9 9 0 1 1 1.1 7"/></svg>
        </button>
        <button type="button" aria-label={paused ? "Play drive" : "Pause drive"} title={paused ? "Play" : "Pause"}
          on:click={() => paused = !paused}>
          <svg viewBox="0 0 24 24" aria-hidden="true">
            {#if paused}<path fill="currentColor" d="M6 4v16l13-8Z"/>{:else}<path stroke-width="4" d="M8 5v14M16 5v14"/>{/if}
          </svg>
        </button>
        {/if}
      </div>
    </div>
  {:else}
    <div class="diagram">
      <div class="layers">
        {#if !tractor}
          <div class="rpm-display-tabs" role="group" aria-label="Live display layers">
            {#each layers as layer}
              <button type="button" class:active={layer.active} aria-pressed={layer.active} on:click={() => toggleLayer(layer.id)}>
                {layer.label}
              </button>
            {/each}
          </div>
        {/if}
        <span>{unavailable ? "3D unavailable on this device" : "Tap a pulley to twist the belt"}</span>
      </div>
      <slot />
    </div>
  {/if}

  <div class="editors" bind:this={editor}>
    {#each calc.orderedStages as stage, index (stage.id)}
      {@const row = plan[index]}
      {@const belt = stage.type === "belt"}
      {@const title = (belt ? "Belt " : "Gear ") + stage.labelIndex}
      <div class="pair" class:chosen={layout && picked === stage.id} role="group" aria-label={title}>
        <div class="stage-top">
          <strong>{title}</strong>
          <span>{fmt(stage.outRpm)} rpm</span>
          {#if belt}
            <button type="button" title="Twist belt" aria-label={"Twist belt " + stage.labelIndex} aria-pressed={stage.twisted}
              on:click={() => updateBelt(stage.sourceIndex, "twisted", !stage.twisted)}>
              <svg viewBox="0 0 24 16" aria-hidden="true">
                <path d={stage.twisted ? "M4 4L20 12A4 4 0 0 0 20 4L4 12A4 4 0 0 1 4 4Z" : "M5 4H19A4 4 0 0 1 19 12H5A4 4 0 0 1 5 4Z"}/>
              </svg>
              <span>Twist</span>
            </button>
          {/if}
        </div>
        {#if layout}
          {#if belt}
            <div class="dimensions">
              {#each ["centers","offset"] as key}
                <label>
                  <span>{key === "centers" ? "Centers" : "Offset"}</span>
                  <span class="diameter">
                    <input type="number" required inputmode="decimal" step="any"
                      min={key === "centers" ? row.min : 0} max={key === "centers" ? maxSpacing : maxOffset}
                      aria-label={title + " " + key + " in inches"} value={Number(row[key].toFixed(4))}
                      on:focus={e => { picked=stage.id; e.currentTarget.select(); }}
                      on:change={e => setDistance(e,row,key)}
                      on:keydown={e => { if (e.key === "Enter") e.currentTarget.blur(); }} />
                    <span>in</span>
                  </span>
                </label>
              {/each}
            </div>
            <div class="measure">Belt ≈ {fmt(row.length,2)} in{#if index}<br />Shaft span {fmt(row.span,3)} in{/if}</div>
            {#if row.adjusted}<div class="measure">Adjusted for pulley clearance.</div>{/if}
          {:else}
            <div class="measure">Gear centers {fmt(row.centers,3)} in · fixed by pitch</div>
          {/if}
        {:else}
        <div class="dimensions">
          {#each ["driver", "driven"] as side}
            {@const key = stage.id + "-" + side}
            <label>
              <span>{side === "driver" ? "Driver" : "Driven"}{belt ? "" : " pitch"}</span>
              <span class="diameter">
                <input data-wheel={key} aria-label={title + " " + side + (belt ? " diameter in inches" : " pitch diameter in inches")}
                  type="number" step="any" min="0.0001" inputmode="decimal" enterkeyhint="done"
                  value={stage[side] || ""} required
                  on:focus={e => { selected = key; e.currentTarget.select(); }}
                  on:blur={() => selected = ""}
                  on:input={e => edit(stage, side, e.currentTarget.value)}
                  on:keydown={e => keydown(e,stage,side)} />
                <span>in</span>
              </span>
            </label>
          {/each}
        </div>
        {/if}
      </div>
    {:else}
      <p>Add a belt or gear in settings to connect the drive.</p>
    {/each}
  </div>
</div>

<style>
  .readouts, .display { min-width: 0; container-type: inline-size; }
  .readouts {
    display: flex; flex-wrap: wrap; align-items: center; gap: 6px 12px;
    padding: 10px 14px; border-bottom: 1px solid var(--line); background: white;
  }
  .readouts h3.drive-reading { display: grid; gap: 1px; font-size: .76rem; font-weight: 650; line-height: 1.25; }
  .readouts h3 strong { font-size: 1.46rem; }
  .verdict { font-weight: 650; font-size: .78rem; color: #7e501e; }
  .verdict.good { color: #17634d; }
  .axle { display:flex; align-items:center; gap:6px; font-size:.8rem; font-weight:700; color:var(--teal-dark); cursor:pointer; min-height:32px; }
  .axle input { width:17px; height:17px; accent-color:var(--teal-dark); }
  .throttle { display: grid; margin-left: auto; gap: 2px; flex: 0 1 215px; min-width: 110px; }
  .throttle span { display: flex; justify-content: space-between; font-size: .76rem; color: var(--muted); font-weight: 650; }
  .throttle strong { color: var(--teal-dark); }
  .throttle input { width: 100%; margin: 0; accent-color: var(--teal); }
  .views { display: flex; background: #edf2ef; padding: 3px; border-radius: 7px; }
  .views button, .model-tools button, .stage-top button {
    font-size: .78rem; font-weight: 700; color: var(--teal-dark); padding: 5px 10px; border-radius: 5px;
  }
  .views button[aria-pressed=true], .stage-top button[aria-pressed=true] { background: var(--teal-dark); color: white; }
  .views button:disabled { opacity: .52; }
  .display { min-height: 0; display: grid; grid-template-rows: minmax(0,1fr) auto; }
  .model {
    min-height: 0; position: relative; overflow: hidden;
    background: linear-gradient(#3b716410 1px,transparent 1px) center / 24px 24px,
      linear-gradient(90deg,#3b716410 1px,transparent 1px) center / 24px 24px,
      radial-gradient(ellipse at 50% 35%,#fafcf8,#e4eeea);
  }
  canvas { display: block; width: 100%; height: 100%; touch-action: pan-y; cursor: grab; }
  canvas:active { cursor: grabbing; }
  .edit-tip {
    position: absolute; left: 12px; top: 12px; font-size: .76rem; font-weight: 600;
    color: #45625b; pointer-events: none;
  }
  .model-tools { position: absolute; top: 9px; right: 9px; display: flex; gap: 5px; }
  .model-tools button { background: #ffffffed; padding: 8px; border: 1px solid #bfd1c8; }
  @container (max-width: 355px) {
    .edit-tip { max-width: 99px; }
    .model-tools button { padding: 6px; }
  }
  .layout { padding-top: 42px; }
  .layout canvas { cursor: default; }
  .handles { position:absolute; inset:42px 0 0; pointer-events:none; }
  .handles button {
    position:absolute; transform:translate(-50%,-50%); width:34px; height:34px; border-radius:50%;
    background:#0c5f58; border:2px solid white; color:white; font-size:.88rem; font-weight:750;
    box-shadow:0 2px 7px #153d3690; cursor:grab; touch-action:none; pointer-events:auto;
  }
  .handles button.chosen { background:#965015; box-shadow:0 0 0 3px #ffc875; }
  .pair.chosen { background:#fff8e9; }
  .measure { margin-top:4px; font-size:.74rem; font-weight:600; color:#465e55; }
  .display:has(.layout) .editors { max-height:max(164px, 100vh - 652px); }
  svg { display:block; width:17px; height:17px; fill:none; stroke:currentColor; stroke-width:2; stroke-linecap:round; stroke-linejoin:round; }
  .diagram { min-height:0; display:grid; grid-template-rows:auto minmax(0,1fr); }
  .diagram :global(.rpm-animation-stack.rpm-sequence-view) { display: grid; grid-template-columns: minmax(0,1fr); grid-template-rows:minmax(0,1fr); padding:0; overflow:hidden; }
  .diagram :global(.rpm-animation-stack.rpm-sequence-view > svg.rpm-stage-svg) { height:100%; min-height:0; max-height:100%; }
  .layers { display: flex; align-items: center; justify-content: space-between; flex-wrap:wrap; gap: 4px; padding: 5px 10px; color:var(--muted); font-size: .75rem; }
  .editors {
    display: grid; grid-template-columns: repeat(auto-fit,minmax(min(100%,max(142px, 27%)),1fr));
    background: var(--line); gap: 1px; border-top: 1px solid var(--line); max-height: min(25vh,225px); overflow: auto;
  }
  .editors p { padding: 12px; background: white; font-size: .84rem; }
  .pair { background: white; padding: 6px 14px 12px; min-width:0; }
  .pair:focus-within { background: #f3faf6; }
  .stage-top { display: flex; align-items: center; gap: 8px; font-size: .9rem; min-height: 31px; }
  .stage-top > span { color: var(--teal-dark); font-size: .78rem; font-variant-numeric: tabular-nums; font-weight: 600; overflow-wrap:anywhere; }
  .stage-top strong { white-space: nowrap; }
  .stage-top button { margin-left: auto; padding: 4px 6px; display: flex; align-items: center; gap: 5px; border: 1px solid var(--line); }
  .stage-top button svg { width: 18px; height: 16px; }
  .dimensions { display:grid; grid-template-columns:repeat(2,minmax(0,1fr)); gap: 10px; }
  .dimensions label { font-size: .75rem; font-weight: 600; color: #51635d; }
  .diameter { display: flex; align-items: center; background: #fbfdfc; border: 1px solid #9ab5ad; border-radius: 6px; margin-top: 3px; }
  .diameter:focus-within { border-color: var(--teal); box-shadow:0 0 0 2px #11786f35; }
  .diameter:has(input:invalid) { border-color: #bd3927; }
  .diameter input { min-width:0; width:100%; height:36px; appearance:textfield; padding: 3px 8px; font-size: 1rem; font-weight: 700; color: var(--teal-dark); background:none; outline:none; }
  .diameter input::-webkit-inner-spin-button, .diameter input::-webkit-outer-spin-button { appearance:none; }
  .diameter span { padding-right: 8px; font-size: .73rem; font-weight: 500; }
  @container (max-width: 570px) {
    .axle { margin-left:auto; }
    .verdict.tractor { margin-left:0; font-size:.68rem; }
    .readouts h3.drive-reading.tractor { flex-basis:auto; }
    .views button { padding: 6px; font-size: .73rem; }
    .edit-tip { font-size: .7rem; top: 9px; left: 9px; }
    .readouts h3.drive-reading { display:flex; flex-basis: 55%; align-items: baseline; gap: 6px; }
    .readouts h3.drive-reading strong { font-size: 1.1rem; }
    .verdict { margin-left:auto; font-size:.72rem; }
    .throttle { flex: 1 1 35%; margin-left:0; }
    .stage-top { gap:5px; font-size:.79rem; }
    .stage-top > span { font-size:.7rem; }
    .stage-top button span { display:none; }
    .pair { padding: 5px 8px 8px; }
    .dimensions { gap:5px; }
    .diameter input { padding: 2px 4px; }
    .diameter span { padding-right:4px; }
    .dimensions label { font-size:.68rem; }
  }
  @container (max-width: 335px) {
    .verdict.tractor { display:none; }
  }
  @media (min-width: 901px) {
    .editors { max-height: min(225px, max(110px, 100vh - 675px)); }
    .model:not(.layout) { padding-top: 32px; }
  }
  @media (max-width: 900px) {
    .model:not(.layout) { padding-top: 35px; }
    .readouts { padding:7px 9px; }
    .display { grid-template-rows: clamp(180px,min(56vw,36svh),375px) auto; }
    .display:has(.diagram) { grid-template-rows: clamp(220px,64vw,395px) auto; }
    .editors { max-height:none; }
    .display:has(.layout) .editors { max-height:none; }
    .display:has(.layout) { grid-template-rows: clamp(230px,68vw,390px) auto; }
  }
</style>
