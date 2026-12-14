<script>
  import { needsSaveTap, startDesktopDownload } from "../download.js";
  import { recordDownload } from "../site-counts.js";
  import { copyAddress } from "../share.js";

  export let onRequested = () => {};
  let dialog;
  let format = "";
  let title = "";
  let fileName = "";
  let readyFile = null;
  let error = "";
  let requested = false;
  let copied = false;

  export function reset() {
    dialog?.close();
    readyFile = null;
    fileName = "";
    error = "";
    requested = false;
    copied = false;
  }

  export async function prepare(fileFormat) {
    if (!needsSaveTap()) return;
    reset();
    format = fileFormat;
    title = `Preparing your ${format}…`;
    dialog.showModal();
    // Let the browser paint the progress message before synchronous mesh conversion.
    await new Promise(resolve => requestAnimationFrame(() => setTimeout(resolve, 0)));
  }

  export function ready(file) {
    if (!dialog.open) {
      startDesktopDownload(file);
      return;
    }
    readyFile = file;
    fileName = file.fileName;
    title = `Your ${format} is ready`;
  }

  export function fail(message) {
    title = "Couldn’t prepare the file";
    error = message;
  }

  // Leave the actual download to a native link tapped by the user.
  export function requestSave({ fileName: name, pageKey }) {
    void recordDownload(pageKey);
    if (!dialog.open && !needsSaveTap()) return;
    fileName = name;
    title = "Download requested";
    requested = true;
    onRequested(name);
    if (!dialog.open) dialog.showModal();
  }
</script>

<dialog class="download-prompt" bind:this={dialog} aria-label="File download">
  <div role="status" aria-atomic="true">
    <h2>{title}</h2>
    {#if fileName}<p class="filename">{fileName}</p>{/if}
    {#if requested}
      <p>Check <strong>Downloads</strong> in your browser or Files app.</p>
      <p class="help">No file in Facebook? Copy this link, paste it in Chrome or Safari and download again.</p>
    {:else if error}
      <p class="failure">{error}</p>
    {:else if readyFile}
      <p>Tap Save below to start the download.</p>
    {:else}
      <progress aria-label="Preparing file"></progress>
    {/if}
  </div>
  <div class="actions">
    {#if requested}
      <button type="button" on:click={async () => copied = await copyAddress(location.href)}>{copied ? "Link copied" : "Copy design link"}</button>
    {/if}
    {#if readyFile && !requested}
      <a href={readyFile.url} download={readyFile.fileName} on:click={() => requestSave(readyFile)}>
        Save {format}
      </a>
    {/if}
    <button type="button" class:done={requested} on:click={reset}>{requested ? "Done" : "Close"}</button>
  </div>
</dialog>

<style>
  dialog {
    margin: auto; width: min(25rem, 92vw); max-height: 90dvh; padding: 20px;
    color: var(--ink); background: white; border: 0; border-radius: 14px; box-shadow: var(--shadow);
    overflow: auto; overscroll-behavior: contain; text-align: left;
  }
  dialog::backdrop { background: rgb(13 35 31 / 52%); }
  h2 { font-size: 1.22rem; font-weight: 750; line-height: 1.3; }
  p { margin-top: 10px; font-size: .94rem; line-height: 1.45; }
  .filename { overflow-wrap: anywhere; background: #edf5f1; color: var(--teal-dark); padding: 9px 12px; border-radius: 6px; font-size: .86rem; font-weight: 650; }
  .help { color: #52625e; font-size: .84rem; }
  .failure { color: var(--red); }
  progress { width: 100%; accent-color: var(--teal); margin-top: 14px; }
  .actions { display: flex; gap: 10px; margin-top: 18px; }
  button, a { display: grid; place-items: center; min-height: 46px; padding: 6px 16px; font-weight: 700; border-radius: 7px; border: 1px solid var(--line-strong); }
  a, .done { flex: 1; color: white; background: var(--teal-dark); border-color: var(--teal-dark); }
</style>
