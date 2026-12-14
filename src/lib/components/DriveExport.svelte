<script>
  import { onDestroy } from "svelte";
  import { createDownload, releaseDownload } from "../download.js";
  import { copyAddress } from "../share.js";
  import { recordDownload } from "../site-counts.js";

  export let scene;
  export let model;
  export let plan;
  export let mode;
  export let valid;
  export let result;

  let dialog, file, controller, ext;
  let error = false, copied = false, requested = false;
  let progress = 0;

  function close() {
    controller?.abort();
    controller = null;
    releaseDownload(file);
    file = null;
    dialog?.close();
  }
  onDestroy(close);

  async function prepare() {
    progress = 0;
    copied = requested = error = false;
    controller = new AbortController();
    const { signal } = controller;
    dialog.showModal();
    try {
      const {driveMovie, layoutSheet} = await import("../drive-export.js");
      if (signal.aborted) return;
      const data = model.layout
        ? await layoutSheet(scene, model, plan, result)
        : await driveMovie(scene, model, result, signal, n => progress = n);
      if (signal.aborted) return;
      ext = data.ext;
      const name = (model.tractor ? "tractor" : "mixer") + (model.layout ? "-layout" : "-drive");
      file = createDownload(data.blob, name + "." + ext, mode);
    } catch {
      if (!signal.aborted) error = true;
    }
  }
</script>

<button class="export" type="button" on:click={prepare} disabled={!scene || !valid || !model.stages.length}>
  {model.layout ? "Save PDF" : "Save video"}
</button>
<dialog bind:this={dialog} on:cancel={close} aria-label="Save your drive">
  {#if error}
    <h2>Couldn’t create the {model.layout ? "PDF" : "video"} here</h2>
    <p>Copy the drive link and try opening it in another browser.</p>
  {:else if file}
    <h2>{model.layout ? (model.tractor ? "Tractor layout" : "Mixer layout") : "Your drive video"}</h2>
    {#if !model.layout}
      <video src={file.url} controls playsinline muted aria-label="Drive animation"></video>
    {/if}
    <p>{requested ? "Download requested. Check Downloads or Files." : file.fileName}</p>
  {:else}
    <h2>{model.layout ? "Preparing layout…" : "Recording drive…"}</h2>
    {#if !model.layout}
      <progress value={progress} max="1" aria-label="Video progress"></progress>
      <p>Keep this tab open until the video is ready.</p>
    {/if}
  {/if}
  <div>
    {#if file}
      <a href={file.url} download={file.fileName} on:click={() => { requested=true; void recordDownload(mode); }}>
        Download {ext.toUpperCase()}
      </a>
    {/if}
    {#if file || error}
      <button type="button" on:click={async () => copied=await copyAddress(location.href)}>{copied ? "Copied" : "Copy drive link"}</button>
    {/if}
    <button type="button" on:click={close}>{file || error ? "Close" : "Cancel"}</button>
  </div>
</dialog>

<style>
  button, a { padding:8px 10px; font-size:.82rem; font-weight:700; color:var(--teal-dark); border:1px solid #bfd1c8; border-radius:5px; background:white; }
  .export { font-size:.77rem; padding:6px 9px; }
  .export:disabled { opacity:.55; }
  a { background:var(--teal-dark); color:white; }
  dialog { width:min(94vw,510px); margin:auto; border:0; border-radius:12px; padding:20px; color:var(--ink); }
  dialog::backdrop { background:#112a26ad; }
  h2 { font-size:1.2rem; font-weight:750; }
  p { font-size:.9rem; color:var(--muted); margin:8px 0 14px; }
  video, progress { width:100%; margin-top:14px; accent-color:var(--teal); }
  div { display:flex; align-items:center; flex-wrap:wrap; gap:6px; }
</style>
