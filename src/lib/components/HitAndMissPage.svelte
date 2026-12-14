<script>
  import DownloadPrompt from "./DownloadPrompt.svelte";
  import ToolGuide from "./ToolGuide.svelte";
  import { track } from "../workshop.js";
  import { supplySearch } from "../affiliates.js";
  export let initialView = "";
  let downloadPrompt;
  function requestSave(event) {
    downloadPrompt.requestSave({ fileName: event.currentTarget.pathname.split("/").pop(), pageKey: "hit-and-miss" });
  }
  const supplies = [
    ["M3 hardware", "M3 screws and washers kit"],
    ["PLA filament", "PLA basic 1.75 mm filament"],
    ["Adhesive", "PLA model glue"],
  ];
</script>

<DownloadPrompt bind:this={downloadPrompt} />
<main class="engine-shell">
  <section class="preview-panel engine-panel" aria-labelledby="engine-title">
    <header class="engine-heading">
      <div>
        <h1 id="engine-title">Hit &amp; Miss Model</h1>
        <p>31 printed parts · Hand-turned display engine</p>
      </div>
      <div class="downloads">
        <a class="primary-action save-file" href="./hit-and-miss/engine-print-files.zip" download on:click={requestSave}>
          Download all parts + instructions (ZIP)
        </a>
        <a class="secondary-action save-file" href="./hit-and-miss/assembly-guide.pdf" download on:click={requestSave}>
          Assembly instructions (PDF)
        </a>
      </div>
    </header>
    <iframe
      title="Interactive hit-and-miss engine model" src={"./hit-and-miss/index.html" + (initialView ? "?paused&view=" + initialView : "")}></iframe>
    <details class="engine-supplies">
      <summary>Instructions, FAQs and printing supplies</summary>
      <ToolGuide pageKey="hit-and-miss" />
      <p>Check the assembly guide for screw sizes and the printed bearing parts.</p>
      {#each supplies as [label, query]}
        <a href={supplySearch(query)} target="_blank" rel="sponsored noopener noreferrer"
          on:click={() => track("hit-and-miss", "affiliate", label)}>{label}</a>
      {/each}
      <p>As an Amazon Associate I earn from qualifying purchases.</p>
    </details>
  </section>
</main>

<style>
  .engine-shell { min-height: 0; padding: 12px 18px 18px; }
  .engine-panel { height: 100%; grid-template-rows: auto minmax(0, 1fr) auto; }
  .engine-supplies { padding: 7px 12px; font-size: .82rem; border-top: 1px solid var(--line); color: var(--teal-dark); max-height: 40dvh; overflow: auto; }
  summary { font-weight: 700; cursor: pointer; }
  .engine-supplies a { display: inline-block; margin: 6px 12px 0 0; text-decoration: underline; }
  .engine-heading, .downloads { display: flex; align-items: center; flex-wrap: wrap; }
  .engine-heading {
    justify-content: space-between;
    gap: 12px 20px;
    padding: 16px 20px;
    border-bottom: 1px solid var(--line);
  }
  h1 { margin: 0; font-size: 1.6rem; line-height: 1.15; font-weight: 750; }
  p { margin: 3px 0 0; color: var(--muted); font-size: .85rem; }
  .downloads { gap: 8px; }
  .downloads a { padding: 8px 14px; text-align: center; font-size: .88rem; }
  .downloads .secondary-action { border-color: #e5c68f; }
  iframe { width: 100%; height: 100%; border: 0; background: var(--panel); }
  @media (max-width: 700px) {
    .engine-shell { padding: 8px 10px 12px; overflow-y: auto; }
    .engine-panel { min-height: 625px; }
    .engine-panel:has(details[open]) { min-height: 760px; }
    .engine-heading { padding: 10px 12px; gap: 8px; }
    h1 { font-size: 1.3rem; }
    .downloads { width: 100%; }
    .downloads a { flex: 1 1 auto; min-height: 34px; padding: 6px 10px; }
  }
</style>
