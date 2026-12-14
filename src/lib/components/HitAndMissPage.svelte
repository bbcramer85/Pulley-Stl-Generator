<script>
  import { recordDownload } from "../site-counts.js";
  export let onViewerInteraction = () => {};
  export let onCycleComplete = () => {};
  export let onStaticView = () => {};
  export let catalogTourActive = false;

  function listenToViewer(frame) {
    const events = ["pointerdown", "click", "keydown", "focusin", "wheel"];
    let doc;
    function detach() {
      for (const name of events) doc?.removeEventListener(name, onViewerInteraction, true);
    }
    function attach() {
      detach();
      doc = frame.contentDocument;
      for (const name of events) doc?.addEventListener(name, onViewerInteraction, { capture: true, passive: true });
    }
    frame.addEventListener("load", attach);
    attach();
    return { destroy() { detach(); frame.removeEventListener("load", attach); } };
  }
</script>

<main class="engine-shell">
  <section class="preview-panel engine-panel" aria-labelledby="engine-title">
    <header class="engine-heading">
      <div>
        <h1 id="engine-title">Hit &amp; Miss Model</h1>
        <p>31 printed parts · Hand-turned display engine</p>
      </div>
      <div class="downloads">
        <a class="primary-action save-file" href="./hit-and-miss/engine-print-files.zip" download on:click={() => recordDownload("hit-and-miss")}>
          Download all parts + instructions (ZIP)
        </a>
        <a class="secondary-action save-file" href="./hit-and-miss/assembly-guide.pdf" download on:click={() => recordDownload("hit-and-miss")}>
          Assembly instructions (PDF)
        </a>
      </div>
    </header>
    <iframe use:listenToViewer on:engine-cycle-complete={onCycleComplete} on:engine-static={onStaticView}
      data-catalog-tour={catalogTourActive ? "active" : undefined}
      title="Interactive hit-and-miss engine model" src="./hit-and-miss/index.html"></iframe>
  </section>
</main>

<style>
  .engine-shell { min-height: 0; padding: 12px 18px 18px; }
  .engine-panel { height: 100%; grid-template-rows: auto minmax(0, 1fr); }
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
    .engine-shell { padding: 8px 10px 12px; }
    .engine-heading { padding: 10px 12px; gap: 8px; }
    h1 { font-size: 1.3rem; }
    .downloads { width: 100%; }
    .downloads a { flex: 1 1 auto; min-height: 34px; padding: 6px 10px; }
  }
</style>
