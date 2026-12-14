<script>
  import { onDestroy } from "svelte";
  import { createDownload, releaseDownload } from "../download.js";
  import DownloadPrompt from "./DownloadPrompt.svelte";
  import { formatMillimeters } from "../state/control-utils.js";
  import { labelDesigns, labelPrintLayout } from "../wrap-label-layout.js";

  export let spec = null;
  export let projectKey;
  export let project;
  export let params;
  export let engine;
  export let canDownload;
  let kitDownload = null;
  let downloadPrompt;
  export let unit;
  export let onPreviewChange = () => {};

  export let settings;
  $: ({ design, paper, scan } = settings);
  let busy = false;
  let message = "";
  let failed = false;
  let labelDownload = null;
  let destroyed = false;

  $: selected = labelDesigns[design];
  $: includeWrap = design !== "none";
  $: layout = includeWrap && spec ? labelPrintLayout(spec, paper, design, Boolean(scan)) : null;
  $: downloadSettings = { spec, design, paper, scan, projectKey, project, params, engine, unit };
  $: if (downloadSettings) clearLabelDownload();

  function clearLabelDownload() {
    downloadPrompt?.reset();
    releaseDownload(kitDownload);
    kitDownload = null;
    releaseDownload(labelDownload);
    labelDownload = null;
    message = "";
    failed = false;
  }

  async function downloadKit() {
    if (!spec || busy || !canDownload) return;
    const request = downloadSettings;
    busy = true;
    failed = false;
    message = includeWrap ? "Preparing the case, lid and label…" : "Preparing the case and lid…";
    try {
      await downloadPrompt.prepare("ZIP");
      if (destroyed || request !== downloadSettings) return;
      const { makeBatteryKit } = await import("../battery-kit.js");
      const file = await makeBatteryKit(request);
      if (destroyed || request !== downloadSettings) return;
      const name = "dry-cell-" + params.batteryPreset + "-" + params.switchPosition + ".zip";
      kitDownload = createDownload(file, name, projectKey);
      downloadPrompt.ready(kitDownload);
      message = "Project ZIP ready to save.";
    } catch (error) {
      if (destroyed || request !== downloadSettings) return;
      failed = true;
      message = error.message || "Unable to prepare this project.";
      downloadPrompt.fail(message);
    } finally {
      busy = false;
    }
  }

  async function downloadLabel() {
    if (!spec || busy) return;
    const request = downloadSettings;
    busy = true;
    failed = false;
    message = "";
    try {
      await downloadPrompt.prepare("PDF");
      if (destroyed || request !== downloadSettings) return;
      const { makeWrapLabelPdf } = await import("../wrap-label-pdf.js");
      const bytes = await makeWrapLabelPdf(request);
      if (destroyed || request !== downloadSettings) return;
      const size = `${request.spec.width.toFixed(1)}x${request.spec.height.toFixed(1)}mm`;
      const fileName = `vintage-dry-cell-${request.design}-${size}-${request.paper}.pdf`;
      labelDownload = createDownload(new Blob([bytes], { type: "application/pdf" }), fileName, request.projectKey);
      downloadPrompt.ready(labelDownload);
      message = "PDF ready to save.";
    } catch (error) {
      if (destroyed || request !== downloadSettings) return;
      console.error(error);
      failed = true;
      message = request.scan ? "Unable to read that scan. Choose the JPG or PNG file from the archive." : "Unable to create the label PDF. Try again.";
      downloadPrompt.fail(message);
    } finally {
      busy = false;
    }
  }

  onDestroy(() => {
    destroyed = true;
    releaseDownload(kitDownload);
    releaseDownload(labelDownload);
  });
</script>

<DownloadPrompt bind:this={downloadPrompt} onRequested={() => {
  failed = false;
  message = "Download requested. Check your Downloads folder.";
}} />
<section class="wrap-label" aria-labelledby={includeWrap ? "wrapLabelHeading" : "batteryKitHeading"}>
  {#if includeWrap}
    <h2 id="wrapLabelHeading">{selected.name} · Paper wrap</h2>
    <label class="field field-select" for="wrapLabelPaper">
      <span class="field-label"><span>Print format</span></span>
      <span class="select-wrap">
        <select id="wrapLabelPaper" value={paper} on:change={event => onPreviewChange({paper:event.currentTarget.value})}>
          <option value="letter">US Letter sheets</option>
          <option value="single">One-piece print shop PDF</option>
        </select>
      </span>
    </label>
    {#if selected.archive}
      {#key design}
        <div class="archive-scan">
          {#if scan}<p class="hint">Uploaded artwork stays on this device. Choose it again if you open a copied link elsewhere.</p>{/if}
          <p class="hint">The built-in reproduction is ready to print. For the original artwork, <a href={selected.archive} target="_blank" rel="noopener noreferrer">download the TCI scan</a> for personal printing and choose it here. The image stays on this device.</p>
          <label for="wrapLabelScan">Optional archive image</label>
          <input id="wrapLabelScan" type="file" accept=".jpg,.jpeg,.png,image/jpeg,image/png" on:change={(event) => {
            const file = event.currentTarget.files?.[0];
            onPreviewChange(file ? {scan: file, showLabel:true} : {scan: undefined});
          }} />
        </div>
      {/key}
    {/if}
    {#if layout}
      <p class="hint">
        {formatMillimeters(unit, spec.width, spec.height)}.
        {#if paper === "letter"}
          {layout.tiles.length} US Letter {layout.tiles.length === 1 ? "sheet" : "sheets"}, landscape.
        {:else}
          One {formatMillimeters(unit, layout.pageWidth, layout.pageHeight)} sheet.
        {/if}
        Print at 100% / Actual Size.
      </p>
    {/if}
    {#if labelDownload}
      <a class="primary-action save-file" href={labelDownload.url} download={labelDownload.fileName} on:click={() => downloadPrompt.requestSave(labelDownload)}>Save PDF</a>
      <a class="status" href={labelDownload.url} target="_blank" rel="noopener"><u>Open PDF in a new tab</u></a>
    {:else}
      <button class="primary-action label-download" type="button" disabled={!spec || busy} on:click={downloadLabel}>
        {busy ? "Preparing label…" : "Download label PDF"}
      </button>
    {/if}
  {/if}
  <h2 id="batteryKitHeading">Complete project</h2>
  <p class="hint">Includes separate body and lid STLs{includeWrap ? ", the selected wrap PDF" : ""} and assembly instructions.</p>
  {#if kitDownload}
    <a class="primary-action save-file" href={kitDownload.url} download={kitDownload.fileName}
      on:click={() => downloadPrompt.requestSave(kitDownload)}>Save project ZIP</a>
  {:else}
    <button type="button" class="primary-action label-download" disabled={busy || !spec || !canDownload}
      on:click={downloadKit}>Download complete project ZIP</button>
  {/if}
  {#if message}
    <p class:warning={failed} class="status" role="status">{message}</p>
  {/if}
</section>

<style>
  .wrap-label {
    display: grid;
    gap: 10px;
    padding-block: 14px;
    border-top: 1px solid var(--line);
  }

  .wrap-label h2,
  .wrap-label p {
    margin: 0;
  }

  .wrap-label h2 {
    font-size: 0.95rem;
  }

  .archive-scan {
    display: grid;
    gap: 6px;
    padding: 8px;
    border: 1px solid var(--line);
    border-radius: 6px;
  }

  .archive-scan label {
    font-weight: 700;
    font-size: 0.84rem;
  }

  .archive-scan a {
    color: var(--teal-dark);
    text-decoration: underline;
  }

  .archive-scan input {
    width: 100%;
    font-size: 0.84rem;
  }

  .label-download {
    min-height: 42px;
    border-radius: 7px;
    font-weight: 800;
  }
</style>
