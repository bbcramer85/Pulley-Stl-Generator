<script>
  import { onMount, tick } from "svelte";
  import { catalogPartMs, catalogPreviewMs } from "./lib/tour-timing.js";
  import ControlPanel from "./lib/components/ControlPanel.svelte";
  import MetricPills from "./lib/components/MetricPills.svelte";
  import PreviewCanvas from "./lib/components/PreviewCanvas.svelte";
  import CreatorCard from "./lib/components/CreatorCard.svelte";
  import { recordDownload, recordVisit } from "./lib/site-counts.js";
  import SpeedCalculatorPage from "./lib/components/SpeedCalculatorPage.svelte";
  import SiteTotals from "./lib/components/SiteTotals.svelte";
  import HitAndMissPage from "./lib/components/HitAndMissPage.svelte";
  import { createDownload, isBlockingWarning, prepareModelDownload, releaseDownload, startDesktopDownload } from "./lib/download.js";
  import { legacy } from "./lib/legacy.js";
  import { cloneDefaults, createProjectConfigs, projectCategoryForKey, projectKeysByCategory, projectOrder } from "./lib/projects.js";
  import { applyLinkedPreset, normalizeParams } from "./lib/state/control-utils.js";

  const engine = legacy();
  let viewportWidth;
  const projectConfigs = createProjectConfigs();
  const initialParams = Object.fromEntries(projectOrder.map((key) => [key, cloneDefaults(projectConfigs[key])]));
  const defaultMeshView = {
    panX: 0,
    panY: 0,
    rotX: -0.58,
    rotZ: 0.72,
    zoom: 1,
  };
  const batteryProjectHashes = {
    miadyDryCellBattery: "#vintage-dry-cell",
  };
  const projectPreviewViews = {
    speedReductionBracket: {
      rotX: 0,
      rotZ: 0,
      zoom: 1,
    },
    miadyDryCellBattery: {
      rotX: -0.74,
      rotZ: -0.28,
      zoom: 1,
    },
  };

  let projectKey = "flatBeltPulley";
  let workspace = "models";
  let countersReady = false;
  let unit = "in";
  let paramsByProject = initialParams;
  let deletedFeatures = [];
  let mesh = null;
  let derived = null;
  let warnings = [];
  let statusOverride = "";
  let statusOverrideVariant = "";
  let isExporting = false;
  let modelDownload = null;
  let rebuildVersion = 0;
  let wrapSelection = null;
  const catalogTour = [
    ...Object.entries(projectKeysByCategory).flatMap(([workspace, keys]) => keys.map(project => ({
      workspace, project, title: projectConfigs[project].label,
      hint: workspace === "gaskets" ? "Adjust the drawing and save a DXF." : "Set the dimensions and save a printable STL.",
    }))),
    { workspace: "speed", title: "Ice cream mixer", hint: "See how pulley diameter changes mixer RPM." },
    { workspace: "tractor", title: "Tractor drive", hint: "Calculate wheel RPM and ground speed." },
    { workspace: "hit-and-miss", title: "Hit & Miss Engine Model", hint: "Explore the engine and download the complete print kit." },
  ];
  let tourStops = catalogTour;
  const firstTourKey = "workshop-catalog-tour-seen";
  let tourStep = -1;
  let tourSeen = false;
  let tourTimer;
  let tourFade;
  let exampleTimer;
  let tourDiameter;
  let tourPartParams = null;
  let tourTrigger;
  let partPicker;
  let startCue = false;
  let cueTimer;
  let view = {
    ...defaultMeshView,
    showDxfDimensions: false,
  };

  $: activeProject = projectConfigs[projectKey];
  $: phoneLayout = viewportWidth <= 620;
  $: previewTitle = activeProject.exportType === "dxf" ? "Drawing preview" : "Model preview";
  $: activeParams = tourPartParams ?? paramsByProject[projectKey];
  $: labelSpec = derived ? activeProject.labelSpec?.(derived) : null;
  $: engine.setUnit(unit);
  $: metricRows = derived && unit ? activeProject.metrics(derived) : [];
  $: blockingWarnings = warnings.filter(isBlockingWarning);
  $: canDownload = Boolean(mesh) && blockingWarnings.length === 0 && !isExporting;
  $: statusVariant =
    statusOverrideVariant || (blockingWarnings.length > 0 ? "warning" : warnings.length > 0 ? "recommendation" : "");
  $: statusText = statusOverride || (warnings.length > 0 ? warnings.join(" ") : "Ready to export.");
  $: previewContext = {
    projectKey,
    params: activeParams,
    derived,
    formatDimension,
  };
  $: designing = Boolean(projectKeysByCategory[workspace]);
  $: calculating = workspace === "speed" || workspace === "tractor";
  let speedOpened = false;
  let tractorOpened = false;
  $: if (workspace === "speed") speedOpened = true;
  $: if (workspace === "tractor") tractorOpened = true;
  $: counterPageKey = countersReady && tourStep < 0 ? (projectKeysByCategory[workspace] ? projectKey : workspace) : null;
  $: if (countersReady && designing && rebuildVersion === 0) {
    rebuild(paramsByProject[projectKey], { projectKey });
    fitDxfPreviewAfterLayout(projectConfigs[projectKey]);
  }

  function alignProjectToWorkspace(nextWorkspace = workspace) {
    const projectKeys = projectKeysByCategory[nextWorkspace];
    if (!projectKeys || projectKeys.includes(projectKey)) return false;
    projectKey = projectKeys[0];
    return true;
  }

  function handleWrapPreviewChange(selection) {
    wrapSelection = selection;
  }

  function rebuild(nextParams = activeParams, options = {}) {
    const key = options.projectKey || projectKey;
    const project = projectConfigs[key];
    if (!project) return;
    const version = ++rebuildVersion;
    releaseDownload(modelDownload);
    modelDownload = null;
    if (options.clearStatus !== false) {
      statusOverride = "";
      statusOverrideVariant = "";
    }

    try {
      engine.setUnit(unit);
      const raw = normalizeParams(key, nextParams, unit, deletedFeatures);
      const validated = project.validate(raw);
      warnings = validated.warnings;
      if (batteryProjectHashes[key] && warnings.some(isBlockingWarning)) {
        mesh = null;
        derived = null;
        return;
      }
      const generated = project.generate(validated.params);
      if (generated instanceof Promise) {
        mesh = null;
        derived = null;
        statusOverride = "Building the enclosure…";
        generated.then((result) => {
          if (version !== rebuildVersion) return;
          showReadyMesh(result);
          statusOverride = "";
        }).catch(handleGenerationError);
      } else {
        showReadyMesh(generated);
      }
    } catch (error) {
      handleGenerationError(error);
    }

    function showReadyMesh(result) {
      mesh = result;
      derived = result.derived;
    }

    function handleGenerationError(error) {
      if (version !== rebuildVersion) return;
      console.error(error);
      warnings = [
        project.exportType === "dxf"
          ? "Unable to generate this drawing. Try reducing hole, slot, or bore sizes."
          : batteryProjectHashes[key]
            ? "Unable to generate the battery enclosure. Try restoring the default dimensions."
            : "Unable to generate this geometry. Try reducing spoke curve, spoke width, or radius.",
      ];
      statusOverride = "";
      mesh = null;
      derived = null;
    }
  }

  function formatDimension(value) {
    const option = engine.unitOptions[unit] || engine.unitOptions.in;
    return `${(value * option.factorFromInch).toFixed(option.decimals)} ${option.label}`;
  }

  function defaultPreviewViewFor(key = projectKey) {
    const preset = projectPreviewViews[key] || defaultMeshView;
    if (key === "miadyDryCellBattery" && paramsByProject[key].part === "cutaway") {
      return { ...preset, rotX: -1.25, rotZ: Math.PI - 0.22 };
    }
    if (key === "miadyDryCellBattery" && paramsByProject[key].part === "breakdown") {
      return { ...preset, rotX: -0.34, rotZ: -0.15 };
    }
    if (key === "miadyDryCellBattery" && paramsByProject[key].switchPosition === "side") {
      return { ...preset, rotZ: preset.rotZ - Math.PI / 2 };
    }
    return preset;
  }

  function applyDefaultPreviewView(key = projectKey) {
    view = {
      ...view,
      ...defaultPreviewViewFor(key),
    };
  }

  function handleProjectChange(nextProjectKey) {
    if (!projectConfigs[nextProjectKey] || nextProjectKey === projectKey) {
      rebuild();
      fitDxfPreviewAfterLayout(activeProject);
      return;
    }
    const nextProject = projectConfigs[nextProjectKey];
    workspace = projectCategoryForKey(nextProjectKey);
    const hash = batteryProjectHashes[nextProjectKey] || (workspace === "gaskets" ? "#gaskets" : "");
    window.history.replaceState(null, "", window.location.pathname + window.location.search + hash);
    projectKey = nextProjectKey;
    applyDefaultPreviewView(nextProjectKey);
    rebuild(paramsByProject[nextProjectKey], { projectKey: nextProjectKey });
    fitDxfPreviewAfterLayout(nextProject);
  }

  function handleFieldChange(fieldKey, value) {
    let nextParams = {
      ...activeParams,
      [fieldKey]: value,
    };
    nextParams = applyLinkedPreset(fieldKey, value, nextParams, engine);
    if (activeProject.applyPreset) nextParams = activeProject.applyPreset(fieldKey, value, nextParams);
    clearHeadGasketDeletedForField(fieldKey);
    paramsByProject = {
      ...paramsByProject,
      [projectKey]: nextParams,
    };
    if (activeProject.previewParts && (fieldKey === "part" || (fieldKey === "switchPosition" && nextParams.part === "assembly"))) {
      applyDefaultPreviewView(projectKey);
    }
    rebuild(nextParams);
    fitDxfPreviewAfterLayout(activeProject);
  }

  function handleUnitChange(nextUnit) {
    if (!engine.unitOptions[nextUnit] || nextUnit === unit) return;
    unit = nextUnit;
    rebuild(activeParams);
    fitDxfPreviewAfterLayout(activeProject);
  }

  function handleReset() {
    const nextParams = cloneDefaults(activeProject);
    unit = "in";
    if (projectKey === "headGasket") deletedFeatures = [];
    paramsByProject = {
      ...paramsByProject,
      [projectKey]: nextParams,
    };
    view = {
      ...view,
      ...defaultPreviewViewFor(projectKey),
      showDxfDimensions: false,
    };
    rebuild(nextParams);
    fitDxfPreviewAfterLayout(activeProject);
  }

  async function handleDownload() {
    if (!canDownload) return;
    const version = rebuildVersion;
    const downloadPageKey = projectKey;
    isExporting = true;
    statusOverrideVariant = "";
    statusOverride = "Preparing your file…";

    try {
      const { blob, fileName, exportResult } = await prepareModelDownload({
        engine,
        project: activeProject,
        params: activeParams,
        mesh,
        unit,
      });
      if (version !== rebuildVersion) return;
      modelDownload = createDownload(blob, fileName, downloadPageKey);
      startDesktopDownload(modelDownload);
      statusOverride = exportResult
        ? `One-piece STL ready to save. Joined ${exportResult.sourceComponentCount} shells into ${exportResult.unionedComponentCount} closed mesh.`
        : "File ready to save.";
    } catch (error) {
      if (version !== rebuildVersion) return;
      console.error(error);
      statusOverride = error?.message || "Unable to prepare this download.";
      statusOverrideVariant = "warning";
    } finally {
      isExporting = false;
    }
  }

  function clearHeadGasketDeletedForField(fieldKey) {
    if (projectKey !== "headGasket") return;
    if (fieldKey === "gasketBoltCount") {
      deletedFeatures = deletedFeatures.filter((feature) => feature.type !== "bolt");
    }
    if (fieldKey === "gasketSlotCount") {
      deletedFeatures = deletedFeatures.filter((feature) => feature.type !== "slot");
    }
  }

  function handleHeadGasketDelete(target) {
    if (!mesh?.hitTargets?.includes(target)) return;
    deletedFeatures = [...deletedFeatures, { type: target.type, index: target.index }];
    rebuild(activeParams);
  }

  function undoGasketRemoval() {
    deletedFeatures = deletedFeatures.slice(0, -1);
    rebuild(activeParams);
  }

  function fitDxfPreviewAfterLayout(project = activeProject) {
    if (project?.exportType !== "dxf") return;
    view = { ...view, zoom: 1, panX: 0, panY: 0 };
  }

  function setPreviewZoom(zoom) {
    view = {
      ...view,
      zoom: Math.min(5.5, Math.max(0.35, zoom)),
    };
  }

  function resetPreviewView() {
    view = {
      ...view,
      ...defaultPreviewViewFor(projectKey),
    };
  }

  function syncWorkspaceFromHash(event) {
    if (event) stopWorkshopTour();
    const previousProjectKey = projectKey;
    if (window.location.hash === "#hit-and-miss") {
      workspace = "hit-and-miss";
      return;
    }
    if (["#calculator", "#rpm-calculator"].includes(window.location.hash)) {
      workspace = "speed";
      return;
    }
    if (window.location.hash === "#tractor") {
      workspace = "tractor";
      return;
    }

    let hash = window.location.hash;
    if (hash === "#miady-dry-cell") {
      hash = batteryProjectHashes.miadyDryCellBattery;
      window.history.replaceState(null, "", `${window.location.pathname}${window.location.search}${hash}`);
    }
    workspace = hash === "#gaskets" ? "gaskets" : "models";
    const linkedProject = Object.keys(batteryProjectHashes).find((key) => batteryProjectHashes[key] === hash);
    if (linkedProject) projectKey = linkedProject;
    alignProjectToWorkspace();
    if (projectKey !== previousProjectKey) {
      applyDefaultPreviewView(projectKey);
      if (event) {
        rebuild(paramsByProject[projectKey], { projectKey });
        fitDxfPreviewAfterLayout(projectConfigs[projectKey]);
      }
    }
  }

  function setWorkspace(nextWorkspace) {
    const previousProjectKey = projectKey;
    workspace = nextWorkspace;
    alignProjectToWorkspace(nextWorkspace);
    const workspaceHashes = { speed: "#rpm-calculator", tractor: "#tractor", gaskets: "#gaskets", "hit-and-miss": "#hit-and-miss" };
    const nextHash = workspaceHashes[nextWorkspace] ?? batteryProjectHashes[projectKey] ?? "";
    const nextUrl = `${window.location.pathname}${window.location.search}${nextHash}`;
    window.history.replaceState(null, "", nextUrl);
    if (projectKey !== previousProjectKey) {
      applyDefaultPreviewView(projectKey);
      rebuild(paramsByProject[projectKey], { projectKey });
      fitDxfPreviewAfterLayout(projectConfigs[projectKey]);
    }
  }

  function clearTourStep() {
    clearTimeout(tourTimer);
    clearTimeout(exampleTimer);
    tourFade?.cancel();
    tourDiameter = undefined;
    if (tourPartParams) {
      tourPartParams = null;
      rebuild(paramsByProject[projectKey]);
    }
  }

  function stopWorkshopTour() {
    clearTimeout(cueTimer);
    startCue = false;
    if (tourStep < 0) return;
    clearTourStep();
    tourStep = -1;
  }

  function showTourDiameter(diameter) {
    tourDiameter = diameter;
    if (tourStops[tourStep]?.project === "flatBeltPulley") {
      tourPartParams = { ...cloneDefaults(projectConfigs.flatBeltPulley), diameter };
      rebuild(tourPartParams);
    }
  }

  async function showTourStep(step) {
    clearTourStep();
    tourStep = step;
    const stop = tourStops[step];
    if (stop.project && projectKey !== stop.project) handleProjectChange(stop.project);
    else setWorkspace(stop.workspace);
    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const dwellMs = stop.project ? catalogPartMs : catalogPreviewMs;
    if (stop.project === "flatBeltPulley" || stop.workspace === "speed") {
      showTourDiameter(reducedMotion ? 7 : 5);
      if (!reducedMotion) exampleTimer = setTimeout(() => showTourDiameter(7), dwellMs / 2);
    }
    await tick();
    if (tourStep !== step) return;
    if (!reducedMotion) {
      const preview = document.querySelector(".app-shell .preview-panel, .calculator-shell:not([hidden]) .rpm-output, .engine-shell");
      tourFade = preview?.animate([{ opacity: 0.85 }, { opacity: 1 }], { duration: 120, easing: "ease-out" });
    }
    if (stop.workspace === "hit-and-miss") {
      // A stalled iframe must not strand the visitor at the end of the tour.
      tourTimer = setTimeout(finishEngineStop, 45000);
    } else {
      tourTimer = setTimeout(() => showTourStep(step + 1), dwellMs);
    }
  }

  function finishEngineStop() {
    if (tourStops[tourStep]?.workspace !== "hit-and-miss") return;
    const restoreFocus = document.activeElement?.closest(".tour-card");
    stopWorkshopTour();
    if (projectKey === "flatBeltPulley") setWorkspace("models");
    else handleProjectChange("flatBeltPulley");
    if (restoreFocus) tick().then(() => partPicker?.focus());
    startCue = true;
    cueTimer = setTimeout(() => { startCue = false; }, 5000);
  }

  function holdStaticEngine() {
    if (tourStops[tourStep]?.workspace !== "hit-and-miss") return;
    clearTimeout(tourTimer);
    tourTimer = setTimeout(finishEngineStop, catalogPreviewMs);
  }

  function toggleWorkshopTour() {
    if (tourStep >= 0) return stopWorkshopTour();
    startWorkshopTour();
  }

  function startWorkshopTour(landingKey = "flatBeltPulley") {
    stopWorkshopTour();
    tourSeen = true;
    try { localStorage.setItem(firstTourKey, "1"); } catch { /* Storage is optional. */ }
    const landing = catalogTour.find(stop => (stop.project ?? stop.workspace) === landingKey);
    tourStops = landing && landing.workspace !== "hit-and-miss" ? [landing, ...catalogTour.filter(stop => stop !== landing)] : catalogTour;
    showTourStep(0);
  }

  function handleTourInteraction(event) {
    if (tourStep < 0 && !startCue) return;
    if (event.key === "Escape" || !event.target.closest?.("[data-tour-control]")) stopWorkshopTour();
  }

  onMount(() => {
    try { tourSeen = localStorage.getItem(firstTourKey) === "1"; } catch { /* Storage is optional. */ }
    const events = ["pointerdown", "click", "keydown", "focusin", "input", "change", "wheel"];
    for (const name of events) document.addEventListener(name, handleTourInteraction, { capture: true, passive: true });
    const startOnFirstVisit = () => {
      if (!tourSeen && !document.hidden && !window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
        const landingKey = projectKeysByCategory[workspace] ? projectKey : workspace;
        void recordVisit(landingKey);
        startWorkshopTour(landingKey);
      }
    };
    const handleVisibility = () => {
      if (document.hidden) stopWorkshopTour();
      else startOnFirstVisit();
    };
    document.addEventListener("visibilitychange", handleVisibility);
    if ("scrollRestoration" in window.history) {
      window.history.scrollRestoration = "manual";
    }
    syncWorkspaceFromHash();
    window.addEventListener("hashchange", syncWorkspaceFromHash);
    countersReady = true;
    startOnFirstVisit();
    return () => {
      clearTimeout(cueTimer);
      clearTimeout(tourTimer);
      clearTimeout(exampleTimer);
      for (const name of events) document.removeEventListener(name, handleTourInteraction, true);
      document.removeEventListener("visibilitychange", handleVisibility);
      window.removeEventListener("hashchange", syncWorkspaceFromHash);
      releaseDownload(modelDownload);
    };
  });
</script>

<svelte:window bind:innerWidth={viewportWidth} />

{#snippet partDownloadAction()}
  {#if modelDownload}
    <a class="export-action" href={modelDownload.url} download={modelDownload.fileName} on:click={() => recordDownload(modelDownload.pageKey)}>Save {activeProject.exportType === "dxf" ? "DXF" : "STL"}</a>
  {:else}
    <button type="button" class="export-action" disabled={!canDownload} on:click={handleDownload}>{activeProject.downloadLabel || "Download STL"}</button>
  {/if}
{/snippet}

{#snippet partSelection()}
  <label class="tool-picker">Design a part
    <select bind:this={partPicker} value={projectKey} on:change={(event) => handleProjectChange(event.currentTarget.value)}>
      {#each Object.entries(projectKeysByCategory) as [category, keys]}
        <optgroup label={category === "models" ? "3D printable parts (STL)" : "Gasket drawings (DXF)"}>
          {#each keys as key}<option value={key}>{projectConfigs[key].label}</option>{/each}
        </optgroup>
      {/each}
    </select>
    {#if startCue}<span class="start-cue" aria-hidden="true">Start here</span>{/if}
  </label>
{/snippet}

<div class="workspace workshop with-workbar">
  <header class="workshop-header">
    <CreatorCard />
  </header>

  <div class="workbar" class:show-start-cue={startCue && !phoneLayout}>
    {#if designing && !phoneLayout}
      {@render partSelection()}
    {:else if calculating}
      <label class="tool-picker">Calculate a drive
        <select value={workspace} on:change={(event) => setWorkspace(event.currentTarget.value)}>
          <option value="speed">Ice cream mixer</option>
          <option value="tractor">Tractor drive</option>
        </select>
      </label>
    {/if}
    <nav class="task-nav" aria-label="Workshop tools">
      <button aria-current={designing ? "page" : undefined} on:click={() => setWorkspace(projectCategoryForKey(projectKey))}>Part designer</button>
      <button aria-current={calculating ? "page" : undefined} on:click={() => setWorkspace("speed")}>Drive calculators</button>
      <button aria-current={workspace === "hit-and-miss" ? "page" : undefined} on:click={() => setWorkspace("hit-and-miss")}>Hit &amp; Miss Engine Model</button>
      <button type="button" class="tour-trigger" data-tour-control bind:this={tourTrigger} on:click={toggleWorkshopTour}>
        {tourStep >= 0 ? "End tour" : tourSeen ? "Replay tour" : "Take a quick tour"}
      </button>
    </nav>
    {#if designing && !phoneLayout}
      {@render partDownloadAction()}
    {/if}
  </div>
  {#if designing}
    <div class="app-shell" class:dxf-workspace={activeProject.exportType === "dxf"} class:stacked-designer={phoneLayout || activeProject.exportType === "dxf"}>
      <ControlPanel
        project={activeProject}
        {projectKey}
        params={activeParams}
        {unit}
        {engine}
        {labelSpec}
        onWrapPreviewChange={handleWrapPreviewChange}
        showDxfDimensions={view.showDxfDimensions}
        {statusText}
        {statusVariant}
        onUnitChange={handleUnitChange}
        onFieldChange={handleFieldChange}
        onDxfDimensionsChange={(showDxfDimensions) => {
          view = { ...view, showDxfDimensions, zoom: 1 };
          fitDxfPreviewAfterLayout(activeProject);
        }}
        onReset={handleReset}
      >
        {@render partDownloadAction()}
      </ControlPanel>

      <section class="preview-panel" aria-label={phoneLayout ? previewTitle : undefined}>
        <div class="model-toolbar" class:show-start-cue={startCue && phoneLayout}>
          {#if phoneLayout}
            {@render partSelection()}
            {@render partDownloadAction()}
          {:else}
            <h2>{previewTitle}</h2>
            <div class="model-views">
              {#if activeProject.exportType !== "dxf"}
                <button on:click={() => view = { ...view, rotX: 0, rotZ: 0 }}>Top</button>
                <button on:click={() => view = { ...view, rotX: -Math.PI / 2, rotZ: 0 }}>Front</button>
              {/if}
              <button aria-label="Zoom out" on:click={() => setPreviewZoom(view.zoom / 1.18)}>−</button>
              <button on:click={resetPreviewView}>Fit</button>
              <button aria-label="Zoom in" on:click={() => setPreviewZoom(view.zoom * 1.18)}>+</button>
            </div>
          {/if}
          {#if activeProject.previewParts}
            <div class="battery-view-picker">
              <label for="battery-view">View and export</label>
              <select id="battery-view" value={activeParams.part} on:change={(event) => handleFieldChange("part", event.currentTarget.value)}>
                {#each Object.entries(activeProject.previewParts) as [part, label]}
                  <option value={part}>{label}</option>
                {/each}
              </select>
              <button type="button" class="battery-inside" on:click={() => handleFieldChange("part", activeParams.part === "cutaway" ? "assembly" : "cutaway")}>
                {activeParams.part === "cutaway" ? "Show assembled" : "See inside"}
              </button>
            </div>
          {/if}
          {#if activeProject.exportType === "dxf"}
            <p class="drawing-touch-hint">Pinch to zoom. Drag to explore.</p>
          {:else if phoneLayout}
            <p class="drawing-touch-hint">Pinch to zoom. Drag to rotate.</p>
          {/if}
          {#if projectKey === "headGasket"}
            <div class="gasket-edit-guide">
              <p id="gasket-edit-hint">Click or tap a shaded water jacket port or bolt hole to remove it.</p>
              <p class="gasket-key-hint">Use ← or → to select an opening, then Enter to remove it.</p>
              <span role="status">{deletedFeatures.length ? `${deletedFeatures.length} removed` : ""}</span>
              <button type="button" disabled={!deletedFeatures.length} on:click={undoGasketRemoval} aria-label="Undo last gasket removal">Undo</button>
            </div>
          {/if}
        </div>
        <PreviewCanvas
          {mesh}
          {view}
          {labelSpec}
          {wrapSelection}
          context={previewContext}
          {projectKey}
          onViewChange={(nextView) => {
            view = nextView;
          }}
          onZoomChange={setPreviewZoom}
          onHeadGasketDelete={handleHeadGasketDelete}
        />
        <MetricPills rows={metricRows} />
      </section>
    </div>
  {/if}

  <div class="calculator-shell" hidden={workspace !== "speed"}>
    {#if speedOpened}<SpeedCalculatorPage mode="speed" {phoneLayout} tourDriverDiameter={tourStops[tourStep]?.workspace === "speed" ? tourDiameter : undefined} />{/if}
  </div>

  <div class="calculator-shell" hidden={workspace !== "tractor"}>
    {#if tractorOpened}<SpeedCalculatorPage mode="tractor" />{/if}
  </div>

  {#if workspace === "hit-and-miss"}
    <HitAndMissPage catalogTourActive={tourStep >= 0} onViewerInteraction={stopWorkshopTour} onCycleComplete={finishEngineStop} onStaticView={holdStaticEngine} />
  {/if}
  <SiteTotals pageKey={counterPageKey} />
  {#if tourStep >= 0}
    <aside class="tour-card" aria-label="Workshop tour">
      <div aria-live="polite" aria-atomic="true">
        <p class="tour-position">Workshop tour · {tourStep + 1} of {tourStops.length}</p>
        <h2>{tourStops[tourStep].title}</h2>
        <p>{tourStops[tourStep].hint}</p>
      </div>
      <button type="button" data-tour-control on:click={() => { stopWorkshopTour(); tourTrigger.focus(); }}>Stay here</button>
    </aside>
  {/if}
</div>
