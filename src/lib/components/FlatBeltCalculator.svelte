<script>
  import { beltPath } from "../preview/drive-layout.js";
  import { defaultBelt, solveBelt, tapeMeasure, validBelt } from "../flat-belt.js";
  import { sharePath, updateAddress, copyAddress } from "../share.js";
  import ToolGuide from "./ToolGuide.svelte";

  export let active;
  export let shared;
  let settings = validBelt(shared) ? { ...shared } : { ...defaultBelt };
  let copied = false;
  let paused = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const previewRpm = 10;
  const driverPeriod = 60 / previewRpm;
  const fields = { driver: "Driver diameter", driven: "Driven diameter", centers: "Shaft center distance",
    length: "Finished belt length", extra: "Splice allowance" };
  const number = (n, decimals = 2) => Number(n.toFixed(decimals)).toLocaleString("en-US", { maximumFractionDigits: decimals });
  $: metric = settings.unit === "mm";
  $: factor = metric ? 25.4 : 1;
  $: distance = n => number(n*factor, metric ? 2 : 3) + " " + settings.unit;
  $: result = solveBelt(settings);
  $: lengthMode = settings.solve === "length";
  $: answer = result[settings.solve];
  $: path = sharePath("flatBelt", result.error ? undefined : settings);
  $: if (active) updateAddress("flatBelt", path);
  $: if (path) copied = false;
  $: drawing = !result.error && diagram(settings, result.centers);

  function setMode(solve) {
    if (settings.solve === solve) return;
    const previous = settings.solve;
    settings = { ...settings, solve, [previous]: result[previous] || defaultBelt[previous] };
  }

  function diagram({ driver, driven, crossed }, centers) {
    const scale = Math.min(616/(centers+(driver+driven)/2), 212/Math.max(driver,driven));
    const r = scale*driver/2, s = scale*driven/2;
    const x = (680 - centers*scale + r-s)/2, end = x+centers*scale;
    const points = beltPath({ x, end, r, s, twisted: crossed });
    return { x, end, r, s, points: points.map(([a,b]) => a + "," + b).join(" ") };
  }
</script>

{#snippet field(key)}
  <label>
    {fields[key]}
    <span class="entry">
      <input type="number" min="0" step="any" inputmode="decimal" aria-label={fields[key]}
        value={Number.isFinite(settings[key]) ? Number((settings[key]*factor).toFixed(metric ? 3 : 5)) : ""}
        on:input={event => settings = { ...settings, [key]: event.currentTarget.valueAsNumber / factor }} />
      <span>{settings.unit}</span>
    </span>
  </label>
{/snippet}

{#snippet pulley(x,r,period,reverse)}
  <g transform={"translate("+x+" 0) scale("+r/100+")"}>
    <g class="rotor" style:animation-duration={period+"s"} style:animation-direction={reverse ? "reverse" : "normal"}>
      <circle r="94" fill="#f6f7f2" stroke="#214842" stroke-width="12" />
      {#each [0,60,120,180,240,300] as deg}
        <path d="M -15 0 Q -6 -42 -12 -90 H 12 Q 6 -42 15 0 Z" fill="#32645a" transform={"rotate("+deg+")"}/>
      {/each}
      <circle r="23" fill="#264c46" stroke="#be924e" stroke-width="3"/>
      <circle r="9" fill="#f7f5ea" />
      <circle cy="-79" r="6" fill="#ffda88" />
    </g>
  </g>
{/snippet}

<section class="belt-page" aria-label="Flat belt calculator">
  <div class="quick-result" aria-live="polite">
    {#if result.error}{result.error}
    {:else}
      {lengthMode ? "Belt length" : "Center distance"} <b>{distance(answer)}</b>
    {/if}
  </div>
  <div class="belt-layout">
    <div class="setup panel">
      <header><h1>Flat belt length</h1><button class="plain" on:click={() => settings = { ...defaultBelt }}>Reset</button></header>
      <div class="line">
        <strong>Units</strong>
        <div class="switch">
          {#each ["in","mm"] as unit}
            <button aria-pressed={settings.unit === unit} on:click={() => settings.unit = unit}>{unit === "in" ? "Inches" : "mm"}</button>
          {/each}
        </div>
      </div>
      <div>
        <strong>Find</strong>
        <div class="switch choices">
          <button aria-pressed={lengthMode} on:click={() => setMode("length")}>Belt length</button>
          <button aria-pressed={!lengthMode} on:click={() => setMode("centers")}>Center distance</button>
        </div>
      </div>
      <div class="inputs">
        {@render field("driver")}
        {@render field("driven")}
        <div class="full">{@render field(lengthMode ? "centers" : "length")}</div>
      </div>
      <div class="line">
        <strong>Belt layout</strong>
        <div class="switch">
          <button aria-pressed={!settings.crossed} on:click={() => settings.crossed = false}>Open</button>
          <button aria-pressed={settings.crossed} on:click={() => settings.crossed = true}>Crossed</button>
        </div>
      </div>
      {@render field("extra")}
      {#if settings.extra > 0 && !result.error}
        <p aria-live="polite">Cut length including allowance <strong>{distance(result.cut)}</strong></p>
      {:else}
        <p>Leave the allowance at zero for an endless belt.</p>
      {/if}
      <ToolGuide pageKey="flatBelt" />
    </div>

    <div class="output panel">
      <header>
        <div aria-live="polite">
          <h2>{lengthMode ? "Finished belt length" : "Shaft center distance"}</h2>
          {#if !result.error}
            <div class="value">{distance(answer)}</div>
            <p>{metric ? number(answer,3) + " in" : tapeMeasure(answer) + " to nearest 1/16"} · {metric ? tapeMeasure(answer) + " to nearest 1/16" : number(answer*25.4,1) + " mm"}</p>
          {/if}
        </div>
        <button class="copy" disabled={!!result.error} on:click={async () => copied = await copyAddress(path)}>{copied ? "Copied!" : "Copy link"}</button>
      </header>
      {#if result.error}
        <p role="alert">{result.error}</p>
      {:else}
        <div class="sketch" class:paused={paused || !active}>
          <svg viewBox="0 0 680 346" role="img" aria-label={settings.crossed ? "Crossed belt between two pulleys" : "Open belt between two pulleys"}>
            <g transform="translate(0 147)">
              {@render pulley(drawing.x, drawing.r, driverPeriod, false)}
              {@render pulley(drawing.end, drawing.s, driverPeriod * settings.driven / settings.driver, settings.crossed)}
              <polyline points={drawing.points} fill="none" stroke="#633e23" stroke-width="8" stroke-linejoin="round"/>
              <polyline points={drawing.points} fill="none" stroke="#c38a47" stroke-width="4" stroke-linejoin="round"/>
              <polyline class="travel" points={drawing.points} pathLength="1000" fill="none"
                stroke="#ffe0a0" stroke-width="3" stroke-dasharray="5 45"
                style:animation-duration={driverPeriod * result.length / (Math.PI * settings.driver) + "s"} />
              <path d={"M"+drawing.x+" 0 V158 M"+drawing.end+" 0 V158"} stroke="#496969" stroke-dasharray="5 5"/>
              <path d={"M"+drawing.x+" 147 H"+drawing.end} stroke="#264c46" stroke-width="2"/>
              {#each [drawing.x,drawing.end] as pos}
                <path d={"M"+(pos-5)+" 155 l10 -16"} stroke="#264c46" stroke-width="2"/>
              {/each}
              <text x={(drawing.x+drawing.end)/2} y="180">{distance(result.centers)} centers</text>
            </g>
            <text x="26" y="24" text-anchor="start">Driver · {distance(settings.driver)}</text>
            <text x="654" y="24" text-anchor="end">Driven · {distance(settings.driven)}</text>
          </svg>
          <div class="playback">
            <p>{settings.crossed ? "Opposite rotation" : "Same rotation"} · {previewRpm} rpm preview</p>
            <button on:click={() => paused = !paused}>{paused ? "Play" : "Pause"}</button>
          </div>
        </div>
      {/if}
    </div>
  </div>
</section>

<style>
  .belt-page { min-width:0; min-height:0; overflow:auto; color:var(--ink); }
  .quick-result { display:none; }
  .belt-layout { display:grid; grid-template-columns:minmax(320px,360px) minmax(0,1fr); gap:16px; margin:0 auto; max-width:1260px; align-items:start; }
  .panel { border:1px solid var(--line); background:white; border-radius:10px; box-shadow:var(--shadow); min-width:0; }
  .setup { display:grid; gap:16px; padding:20px; }
  header,.line { display:flex; align-items:center; justify-content:space-between; gap:10px; }
  h1 { font-size:1.3rem; font-weight:750; }
  h2,strong,label,button { font-size:.89rem; font-weight:650; }
  p { font-size:.83rem; line-height:1.45; color:#516963; }
  button { color:var(--teal-dark); padding:8px 12px; border-radius:6px; cursor:pointer; }
  button:hover { background:#e4eeea; }
  .switch { display:flex; border:1px solid var(--line); padding:3px; border-radius:8px; background:#f2f5f3; }
  .switch button { flex:1; white-space:nowrap; }
  .switch button[aria-pressed="true"], .copy { color:white; background:var(--teal-dark); }
  .copy:hover { background:#15443c; }
  .copy:disabled { opacity:.5; }
  .choices { margin-top:6px; }
  .inputs { display:grid; grid-template-columns:repeat(2,minmax(0,1fr)); gap:14px 10px; }
  .full { grid-column:1/-1; }
  .entry { display:flex; align-items:center; margin-top:6px; border:1px solid var(--line-strong); border-radius:6px; background:#fbfcfc; }
  .entry:focus-within { outline:2px solid var(--teal); }
  .entry span { padding-right:9px; font-size:.8rem; color:#617470; }
  input { width:0; flex:1; min-width:0; background:none; padding:10px; font-size:1rem; font-weight:500; outline:none; }
  .output { overflow:hidden; }
  .output header { padding:18px 22px; }
  .value { font-size:clamp(1.8rem,3vw,2.4rem); font-weight:750; color:var(--teal-dark); line-height:1.25; }
  .sketch { background-color:#edf3ef; background-image:linear-gradient(#dfe8e3 1px,transparent 1px),linear-gradient(90deg,#dfe8e3 1px,transparent 1px); background-size:24px 24px; padding:12px; border-top:1px solid var(--line); }
  svg { width:100%; max-height:38vh; display:block; }
  text { fill:#284a44; font-size:19px; font-weight:650; }
  g text { text-anchor:middle; }
  .rotor { animation: spin linear infinite; }
  .travel { animation: travel linear infinite; }
  .paused .rotor, .paused .travel { animation-play-state: paused; }
  @keyframes spin { to { transform: rotate(360deg); } }
  @keyframes travel { to { stroke-dashoffset: -1000; } }
  .playback { display:flex; justify-content:center; align-items:center; gap:10px; }
  .playback button { background:white; border:1px solid var(--line-strong); min-width:72px; }
  .sketch p { text-align:center; color:#254c42; font-weight:650; }
  [role="alert"] { color:#963b18; padding:18px; background:#fff4e9; }
  @media(max-width:800px) {
    .quick-result { display:flex; align-items:center; justify-content:space-between; position:sticky; top:0; z-index:1; color:white; background:#1c4640; padding:10px 14px; border-radius:8px; font-size:.92rem; margin-bottom:8px; }
    .quick-result b { font-size:1.12rem; }
    .belt-page { scroll-padding-top:60px; }
    .belt-layout { grid-template-columns:1fr; gap:10px; }
    .setup { padding:14px; gap:10px; }
    .output header { padding:14px; }
    .copy { flex-shrink:0; }
    text { font-size:23px; }
    .choices button { padding-inline:4px; }
  }
</style>
