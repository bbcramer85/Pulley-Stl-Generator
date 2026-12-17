<script>
  import { onMount, tick } from "svelte";
  import { catalogPartMs, catalogPreviewMs } from "./lib/tour-timing.js";
  import Catalog from "./lib/components/Catalog.svelte";
  import PartGuide from "./lib/components/PartGuide.svelte";
  import { pageKeyFromSlug, toolLinks } from "./lib/guides.js";
  import { labelDesigns } from "./lib/wrap-label-layout.js";
  import { sharePath, partState, restoreDesign, readDesign, updateAddress, copyAddress } from "./lib/share.js";
  import { readSettings, saveSettings, restorePart, track } from "./lib/workshop.js";
  import ControlPanel from "./lib/components/ControlPanel.svelte";
  import MetricPills from "./lib/components/MetricPills.svelte";
  import PreviewCanvas from "./lib/components/PreviewCanvas.svelte";
  import CreatorCard from "./lib/components/CreatorCard.svelte";
  import { recordVisit, setBatteryChoice } from "./lib/site-counts.js";
  import DownloadPrompt from "./lib/components/DownloadPrompt.svelte";
  import FlatBeltCalculator from "./lib/components/FlatBeltCalculator.svelte";
  import SpeedCalculatorPage from "./lib/components/SpeedCalculatorPage.svelte";
  import SiteTotals from "./lib/components/SiteTotals.svelte";
  import HitAndMissPage from "./lib/components/HitAndMissPage.svelte";
  import { createDownload, isBlockingWarning, prepareModelDownload, releaseDownload } from "./lib/download.js";
  import { legacy } from "./lib/legacy.js";
  import { cloneDefaults, createProjectConfigs, projectCategoryForKey, projectKeysByCategory, projectOrder } from "./lib/projects.js";
  import { applyLinkedPreset, formatControlValue, inputBounds, isFieldActive, normalizeParams } from "./lib/state/control-utils.js";

  const engine = legacy();
  let viewportWidth = window.innerWidth;
  const projectConfigs = createProjectConfigs();
  const initialParams = Object.fromEntries(projectOrder.map((key) => [key, restorePart(key, projectConfigs[key])]));
  const defaultMeshView = {
    panX: 0,
    panY: 0,
    rotX: -0.58,
    rotZ: 0.72,
    zoom: 1,
  };
  const batteryKey = "miadyDryCellBattery";
  // Start inside the case even if the last session ended on a single part.
  // An explicit design link still restores the view selected by its author.
  initialParams[batteryKey].part = projectConfigs[batteryKey].defaults.part;
  const historyByProject = {};
  let undoStack = [];
  let lastEdit;
  let fieldIssue;
  let expanded = false;
  let copyText = "Copy link";
  let copyTimer;
  let tourOrigin;
  let engineEntry = "";
  let motionEnabled = false;
  let activeDrive = "speed";
  let previewPanel;
  let expandButton;
  let guideOpen = false;
  let guideButton;
  let headerHeight = 0;
  let workbarHeight = 0;
  let toolbarHeight = 0;
  let productHeight = 0;
  const productAnchors = {};
  let hoveredProduct = null;

  const defaultWrap = { design: "field-ignitor", paper: "letter", showLabel: true };
  const shortViews = { assembly: "Assembled", body: "Body", lid: "Lid" };
  const shortWraps = { "blue-bell": "Blue Bell", "columbia-ignitor": "Columbia", "workshop-cell": "Workshop" };
  let wrapSettings = defaultWrap;
  let shareError = "";
  let linkedDrive = {};

  function designPath(key = projectKey) {
    const state = partState(key, projectConfigs[key], paramsByProject[key], unit,
      deletedFeatures, view.showDxfDimensions, wrapSettings);
    return sharePath(key, state);
  }

  async function copyProjectLink() {
    if (await copyAddress(designPath())) {
      copyText = "Link copied";
      clearTimeout(copyTimer);
      copyTimer = setTimeout(() => copyText = "Copy link", 1900);
    }
  }

  function updateDesignAddress() {
    if (tourStep >= 0 || !projectKeysByCategory[workspace]) return;
    shareError = "";
    updateAddress(projectKey, designPath());
  }

  function remember() {
    if (warnings.some(isBlockingWarning)) return;
    updateDesignAddress();
    saveSettings(projectKey, {
      params: paramsByProject[projectKey],
      deleted: projectKey === "headGasket" ? deletedFeatures : [],
    });
    saveSettings("preferences", { unit });
  }

  function checkpoint(key, typing = false) {
    const now = Date.now();
    if (!typing || lastEdit?.key !== key || now - lastEdit.time > 900) {
      undoStack = [...undoStack.slice(-19), { params: paramsByProject[projectKey], deletedFeatures, unit, wrap: projectKey === batteryKey ? wrapSettings : null }];
    }
    lastEdit = typing ? { key, time: now } : null;
  }

  function undoEdit() {
    const prior = undoStack.at(-1);
    if (!prior) return;
    undoStack = undoStack.slice(0, -1);
    lastEdit = null;
    paramsByProject[projectKey] = prior.params;
    if (prior.wrap) wrapSettings = prior.wrap;
    if (projectKey === "headGasket") deletedFeatures = prior.deletedFeatures;
    unit = prior.unit;
    applyDefaultPreviewView(projectKey);
    rebuild(prior.params);
    remember();
  }

  function changeProject(key) {
    if (!tourActive) historyByProject[projectKey] = undoStack;
    undoStack = historyByProject[key] ?? [];
    lastEdit = null;
    projectKey = key;
    if (expanded) previewPanel?.close();
    expanded = false;
    copyText = "Copy link";
    tick().then(() => {
      for (const el of document.querySelectorAll(".workshop,.control-panel,.metrics")) el.scrollTop = 0;
    });
  }

  function designPulley(diameter, type) {
    workspace = "models";
    writeLocation(type);
    changeProject(type);
    applyDefaultPreviewView(type);
    unit = "in";
    const key = type === "flatBeltPulley" ? "diameter" : "vOuterDiameter";
    checkpoint(key);
    const params = { ...paramsByProject[type], [key]: diameter };
    paramsByProject[type] = params;
    rebuild(params, { projectKey: type, fieldKey: key });
    remember();
  }

  function toggleExpanded() {
    expanded = !expanded;
    if (expanded) previewPanel.showModal();
    else previewPanel.close();
  }

  const projectPreviewViews = {
    flywheel: { rotX: -1.32, rotZ: -0.25, zoom: 1 },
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
  let unit = readSettings("preferences").unit === "mm" ? "mm" : "in";
  let paramsByProject = initialParams;
  const savedOpenings = readSettings("headGasket").deleted;
  let deletedFeatures = Array.isArray(savedOpenings) ? savedOpenings.filter(item =>
    ["slot", "bolt"].includes(item?.type) && Number.isInteger(item.index) && item.index >= 0) : [];
  let mesh = null;
  let derived = null;
  let warnings = [];
  let statusOverride = "";
  let statusOverrideVariant = "";
  let isExporting = false;
  let modelDownload = null;
  let downloadPrompt;
  let saveRequested = false;
  let rebuildVersion = 0;
  let letteringTimer;
  let letteringPending = false;
  $: includeWrap = projectKey === batteryKey && wrapSettings.design !== "none";
  $: wrapSelection = includeWrap && wrapSettings.showLabel ? wrapSettings : null;
  const catalogTour = [
    ...Object.entries(projectKeysByCategory).flatMap(([workspace, keys]) => keys.map(project => ({
      workspace, project, title: projectConfigs[project].label,
      hint: workspace === "gaskets" ? "Adjust the drawing and save a DXF." : "Set the dimensions and save a printable STL.",
    }))),
    { workspace: "speed", title: "Ice cream mixer", hint: "See how pulley diameter changes mixer RPM." },
    { workspace: "tractor", title: "Tractor drive", hint: "Toggle the axle gears to reverse the wheels." },
    { workspace: "hit-and-miss", title: "Hit & Miss Engine Model", hint: "Explore the engine and download the complete print kit." },
  ];
  const tourStops = catalogTour;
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

  $: tourActive = tourStep >= 0;
  $: activeProject = projectConfigs[projectKey];
  $: flywheelKit = projectKey === "flywheel" && activeParams.deskBase && activeParams.files === "Both (ZIP)";
  $: downloadFormat = includeWrap || flywheelKit ? "ZIP" : activeProject.exportType === "dxf" ? "DXF" : "STL";
  $: phoneLayout = viewportWidth <= 620;
  $: tapToSave = viewportWidth <= 900 || matchMedia("(pointer: coarse)").matches;
  $: previewTitle = activeProject.exportType === "dxf" ? "Drawing preview" : "Model preview";
  $: activeParams = tourPartParams ?? paramsByProject[projectKey];
  $: previewLinks = !tourActive && activeProject.hardwareLinks && ["assembly", "cutaway"].includes(activeParams.part)
    ? activeProject.hardwareLinks(activeParams).filter(link => activeParams.part === "cutaway" || link.product !== "Battery")
    : [];
  $: if (projectKey === batteryKey && !tourActive) setBatteryChoice(activeParams);
  $: labelSpec = derived ? activeProject.labelSpec?.(derived) : null;
  $: engine.setUnit(unit);
  $: metricRows = measurementRows(activeProject, projectKey, activeParams, derived, unit);
  function measurementRows(project, key, params, dimensions, displayUnit) {
    if (!dimensions) return [];
    const rows = project.metrics(dimensions, displayUnit);
    if (key === "flatBeltPulley") {
      rows.unshift(["Diameter", formatDimension(params.diameter)], ["Width", formatDimension(params.overallWidth)]);
    }
    return rows;
  }
  $: blockingWarnings = warnings.filter(isBlockingWarning);
  $: canDownload = Boolean(mesh) && !letteringPending && blockingWarnings.length === 0 && !isExporting;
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
  $: calculating = ["speed", "tractor", "flatBelt"].includes(workspace);
  let beltOpened = false;
  $: if (workspace === "flatBelt") beltOpened = true;
  let speedOpened = false;
  let tractorOpened = false;
  $: if (workspace === "speed") speedOpened = true;
  $: if (workspace === "tractor") tractorOpened = true;
  $: counterPageKey = countersReady && tourStep < 0 ? (projectKeysByCategory[workspace] ? projectKey : workspace) : null;
  function alignProjectToWorkspace(nextWorkspace = workspace) {
    const projectKeys = projectKeysByCategory[nextWorkspace];
    if (!projectKeys || projectKeys.includes(projectKey)) return false;
    changeProject(projectKeys[0]);
    return true;
  }

  function handleWrapPreviewChange(changes) {
    checkpoint("wrap");
    wrapSettings = { ...wrapSettings, ...changes };
    if (changes.design && changes.design !== "none" && activeParams.part === "cutaway") {
      // Show the chosen artwork without changing which pieces are printed.
      paramsByProject[batteryKey] = { ...activeParams, part: "assembly" };
      applyDefaultPreviewView(batteryKey);
      rebuild(paramsByProject[batteryKey]);
      remember();
      return;
    }
    clearPreparedFile();
    statusOverride = statusOverrideVariant = "";
    updateDesignAddress();
  }

  function clearPreparedFile() {
    downloadPrompt?.reset();
    saveRequested = false;
    releaseDownload(modelDownload);
    modelDownload = null;
  }

  function rebuild(nextParams = activeParams, options = {}) {
    const key = options.projectKey || projectKey;
    const project = projectConfigs[key];
    if (!project) return;
    clearTimeout(letteringTimer);
    letteringPending = false;
    const version = ++rebuildVersion;
    clearPreparedFile();
    fieldIssue = null;
    if (options.clearStatus !== false) {
      statusOverride = "";
      statusOverrideVariant = "";
    }

    try {
      engine.setUnit(unit);
      const raw = normalizeParams(key, nextParams, unit, deletedFeatures);
      const validated = project.validate(raw);
      warnings = validated.warnings;
      const fields = project.controlGroups.flatMap(group => group.fields);
      const outside = fields.find(field => {
        const value = nextParams[field.key];
        return typeof value === "number" && isFieldActive(field, nextParams) &&
          (value < field.min - 1e-8 || value > field.max + 1e-8);
      });
      if (outside) {
        const bounds = inputBounds(outside, unit, engine);
        const message = outside.label + " must be between " + bounds.min + " and " + bounds.max + " " + (outside.unit ?? unit) + ".";
        fieldIssue = { key: outside.key, message };
        warnings = [message, ...warnings];
      } else if (warnings.some(isBlockingWarning) && options.fieldKey) {
        const field = fields.find(item => item.key === options.fieldKey);
        if (field) {
          const before = undoStack.at(-1)?.params[field.key];
          const restore = typeof before === "number" && !project.validate({ ...raw, [field.key]: before }).warnings.some(isBlockingWarning);
          fieldIssue = { key: field.key, message: restore
            ? "Try " + formatControlValue(before, field, unit, engine) + " " + (field.unit ?? unit) + " to restore the previous fit."
            : warnings.find(isBlockingWarning) };
        }
      }
      if (outside || ((key === batteryKey || key === "flywheel") && warnings.some(isBlockingWarning))) {
        mesh = null;
        derived = null;
        return;
      }
      const generated = project.generate(validated.params);
      if (generated instanceof Promise) {
        mesh = null;
        derived = null;
        statusOverride = key === "flywheel" ? "Building the flywheel…" : "Building the enclosure…";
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
      if (options.fieldKey === "part" && !matchMedia("(prefers-reduced-motion: reduce)").matches) {
        tick().then(() => document.querySelector("#previewCanvas")?.animate(
          [{ opacity: .25, transform: "scale(.965)" }, { opacity: 1, transform: "scale(1)" }],
          { duration: 320, easing: "ease-out" }));
      }
    }

    function handleGenerationError(error) {
      if (version !== rebuildVersion) return;
      console.error(error);
      warnings = [
        project.exportType === "dxf"
          ? "Unable to generate this drawing. Try reducing hole, slot, or bore sizes."
          : key === "flywheel" ? error.message
          : key === batteryKey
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
      return { ...preset, rotX: -1.13, rotZ: Math.PI - 0.32, zoom: 1.1 };
    }
    if (key === "miadyDryCellBattery" && paramsByProject[key].part === "breakdown") {
      return { ...preset, rotX: -0.34, rotZ: -0.15 };
    }
    if (key === batteryKey && paramsByProject[key].part === "assembly") {
      const side = paramsByProject[key].switchPosition === "side";
      return { ...preset, rotX: -1.2, rotZ: (side ? -Math.PI / 2 : 0) - .08, zoom: 1.06 };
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
    if (!projectConfigs[nextProjectKey]) return;
    if (nextProjectKey === projectKey) {
      rebuild();
      fitDxfPreviewAfterLayout(activeProject);
      return;
    }
    const nextProject = projectConfigs[nextProjectKey];
    workspace = projectCategoryForKey(nextProjectKey);
    writeLocation(nextProjectKey);
    changeProject(nextProjectKey);
    applyDefaultPreviewView(nextProjectKey);
    rebuild(paramsByProject[nextProjectKey], { projectKey: nextProjectKey });
    fitDxfPreviewAfterLayout(nextProject);
  }

  function handleFieldChange(fieldKey, value, typing = false) {
    if (activeParams[fieldKey] === value) return;
    checkpoint(fieldKey, typing);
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
    if (projectKey === "flywheel" && typing && typeof value === "string") {
      clearTimeout(letteringTimer);
      clearPreparedFile();
      rebuildVersion++;
      letteringPending = true;
      statusOverride = "Updating lettering…";
      letteringTimer = setTimeout(() => {
        rebuild(nextParams, { fieldKey });
        remember();
      }, 180);
      return;
    }
    rebuild(nextParams, { fieldKey });
    remember();
    fitDxfPreviewAfterLayout(activeProject);
  }

  function handleUnitChange(nextUnit) {
    lastEdit = null;
    if (!engine.unitOptions[nextUnit] || nextUnit === unit) return;
    unit = nextUnit;
    saveSettings("preferences", { unit });
    updateDesignAddress();
    rebuild(activeParams);
    fitDxfPreviewAfterLayout(activeProject);
  }

  function handleReset() {
    checkpoint("reset");
    const nextParams = cloneDefaults(activeProject);
    if (projectKey === batteryKey) wrapSettings = defaultWrap;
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
    remember();
    fitDxfPreviewAfterLayout(activeProject);
  }

  async function handleDownload() {
    if (!canDownload) return;
    const version = rebuildVersion;
    const downloadPageKey = projectKey;
    const selection = wrapSettings;
    const wrap = includeWrap ? selection : null;
    const stale = () => version !== rebuildVersion || selection !== wrapSettings;
    isExporting = true;
    statusOverrideVariant = "";
    statusOverride = "Preparing your file…";

    try {
      await downloadPrompt.prepare(downloadFormat);
      if (stale()) return;
      let { blob, fileName, exportResult } = await prepareModelDownload({
        engine,
        project: activeProject,
        params: activeParams,
        mesh,
        unit,
      });
      if (stale()) return;
      if (wrap) {
        const spec = labelSpec;
        const { bundleBatteryModel } = await import("./lib/battery-kit.js");
        blob = await bundleBatteryModel(blob, fileName, { spec, ...wrap });
        if (stale()) return;
        fileName = fileName.replace(/\.stl$/i, "-" + wrap.design + ".zip");
      }
      modelDownload = createDownload(blob, fileName, downloadPageKey);
      saveRequested = false;
      downloadPrompt.ready(modelDownload);
      statusOverride = flywheelKit ? "ZIP ready with separate wheel and stand STL files." : wrap ? "ZIP ready with your STL and printable label PDF." : exportResult
        ? `One-piece STL ready to save. Joined ${exportResult.sourceComponentCount} shells into ${exportResult.unionedComponentCount} closed mesh.`
        : "File ready to save.";
    } catch (error) {
      if (stale()) return;
      console.error(error);
      statusOverride = error?.message || "Unable to prepare this download.";
      downloadPrompt.fail(statusOverride);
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
    checkpoint("opening");
    deletedFeatures = [...deletedFeatures, { type: target.type, index: target.index }];
    rebuild(activeParams);
    remember();
  }

  function undoGasketRemoval() {
    checkpoint("restore");
    deletedFeatures = deletedFeatures.slice(0, -1);
    remember();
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

  function writeLocation(key = projectKey) {
    if (tourStep >= 0) return;
    shareError = "";
    if (toolLinks[workspace]) updateAddress(workspace, sharePath(workspace));
    else updateAddress(key, designPath(key));
  }

  function syncWorkspaceFromHash(event) {
    const hash = location.hash.slice(1);
    const slug = location.pathname.replace(/^\/|\/$/g, "").replace(/\.html$/, "");
    const linked = pageKeyFromSlug(hash) || pageKeyFromSlug(slug);
    const encoded = !hash && linked && new URLSearchParams(location.search).get("design");
    const state = encoded ? readDesign(linked, encoded) : null;
    if (event) stopWorkshopTour(false, true);
    engineEntry = "";
    if (toolLinks[linked]) {
      if (encoded) linkedDrive = { ...linkedDrive, [linked]: state || {} };
      setWorkspace(linked);
      return;
    }
    const key = linked || "flatBeltPulley";
    workspace = projectCategoryForKey(key);
    if (projectKey !== key) changeProject(key);
    if (encoded) {
      const design = restoreDesign(key, projectConfigs[key], state);
      if (design) {
        paramsByProject[key] = design.params;
        unit = design.unit;
        if (key === "headGasket") deletedFeatures = design.deleted;
        if (key === batteryKey) wrapSettings = design.wrap ?? defaultWrap;
        view = { ...view, showDxfDimensions: design.dimensions };
      } else {
        shareError = "This design link is incomplete. Check the settings before you download.";
      }
    }
    applyDefaultPreviewView(key);
    rebuild(paramsByProject[key], { projectKey: key });
    if (!shareError && (linked || Object.keys(paramsByProject[key]).some(name =>
      paramsByProject[key][name] !== projectConfigs[key].defaults[name]) || unit !== "in")) writeLocation(key);
  }

  function setWorkspace(nextWorkspace) {
    if (expanded && !projectKeysByCategory[nextWorkspace]) {
      previewPanel?.close();
      expanded = false;
    }
    engineEntry = "";
    workspace = nextWorkspace;
    if (!tourActive && ["speed", "tractor", "flatBelt"].includes(workspace)) activeDrive = workspace;
    if (alignProjectToWorkspace(nextWorkspace) || (projectKeysByCategory[workspace] && !mesh)) {
      applyDefaultPreviewView(projectKey);
      rebuild(paramsByProject[projectKey], { projectKey });
    }
    writeLocation();
  }

  function clearTourStep() {
    clearTimeout(tourTimer);
    clearTimeout(exampleTimer);
    tourFade?.cancel();
    tourDiameter = undefined;
    tourPartParams = null;
  }

  function stopWorkshopTour(completed = false, navigating = false) {
    clearTimeout(cueTimer);
    startCue = false;
    if (tourStep < 0) return;
    const stop = tourStops[tourStep];
    track(stop.project ?? stop.workspace, completed === true ? "complete" : "exit");
    clearTourStep();
    tourStep = -1;
    const destination = completed ? tourOrigin : stop;
    engineEntry = completed !== true && stop.workspace === "hit-and-miss" ? "gear" : "";
    if (destination.project) changeProject(destination.project);
    else changeProject(tourOrigin.base);
    workspace = destination.workspace;
    if (navigating) return;
    if (["speed", "tractor", "flatBelt"].includes(workspace)) activeDrive = workspace;
    applyDefaultPreviewView(projectKey);
    rebuild(paramsByProject[projectKey], { projectKey });
    writeLocation();
  }

  async function showTourStep(step) {
    clearTourStep();
    tourStep = step;
    const stop = tourStops[step];
    workspace = stop.workspace;
    if (stop.project) {
      projectKey = stop.project;
      tourPartParams = cloneDefaults(projectConfigs[projectKey]);
      if (stop.project === "flatBeltPulley" && motionEnabled) {
        tourPartParams.diameter = 5;
        exampleTimer = setTimeout(() => tourPartParams = { ...tourPartParams, diameter: 7 }, catalogPartMs / 2);
      }
    }
    const motion = motionEnabled;
    if (workspace === "speed" && motion) tourDiameter = 5;
    const drive = workspace === "speed" || workspace === "tractor";
    if (drive) {
      // A slow module load or lost graphics context must not stall the tour.
      tourTimer = setTimeout(() => showTourStep(step + 1), 2500);
    }
    await tick();
    if (tourStep !== step) return;
    if (motion) {
      const preview = document.querySelector(".tour-preview, .calculator-shell:not([hidden]) .rpm-output");
      tourFade = preview?.animate([{ opacity: 0.8 }, { opacity: 1 }], { duration: 120 });
    }
    if (drive) return;
    if (workspace === "hit-and-miss") {
      tourTimer = setTimeout(finishTour, catalogPreviewMs);
    } else {
      tourTimer = setTimeout(() => showTourStep(step + 1), catalogPartMs);
    }
  }

  function drivePreviewReady(mode) {
    const step = tourStep;
    if (tourStops[step]?.workspace !== mode) return;
    clearTimeout(tourTimer);
    if (mode === "speed" && motionEnabled) {
      exampleTimer = setTimeout(() => tourDiameter = 7, catalogPreviewMs / 2);
    }
    tourTimer = setTimeout(() => showTourStep(step + 1), catalogPreviewMs);
  }

  function finishTour() {
    const restoreFocus = document.activeElement?.closest(".tour-card");
    stopWorkshopTour(true);
    if (restoreFocus) tick().then(() => (partPicker ?? tourTrigger)?.focus());
    startCue = Boolean(tourOrigin.project);
    cueTimer = setTimeout(() => startCue = false, 5000);
  }

  function toggleWorkshopTour() {
    if (tourStep >= 0) return stopWorkshopTour();
    startWorkshopTour();
  }

  function startWorkshopTour() {
    stopWorkshopTour();
    motionEnabled = !matchMedia("(prefers-reduced-motion: reduce)").matches;
    // Start fetching the 3D previews during the part stops, before their brief appearances.
    void import("./lib/preview/drive-scene.js").catch(() => {});
    const enginePreview = new Image();
    enginePreview.src = motionEnabled ? "./catalog/gear-motion.webp" : "./catalog/gear.webp";
    tourSeen = true;
    try { localStorage.setItem(firstTourKey, "1"); } catch { /* Storage is optional. */ }
    tourOrigin = { workspace, project: projectKeysByCategory[workspace] ? projectKey : null, base: projectKey };
    historyByProject[projectKey] = undoStack;
    undoStack = [];
    track(tourOrigin.project ?? workspace, "start");
    ++rebuildVersion;
    releaseDownload(modelDownload);
    modelDownload = null;
    mesh = null;
    derived = null;
    warnings = [];
    statusOverride = "";
    fieldIssue = null;
    document.querySelector(".workshop").scrollTop = 0;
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
    const directVisit = Boolean(location.hash || location.pathname !== "/");
    const startOnFirstVisit = () => {
      if (!directVisit && !tourSeen && !document.hidden && !window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
        const landingKey = projectKeysByCategory[workspace] ? projectKey : workspace;
        void recordVisit(landingKey);
        startWorkshopTour();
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
      clearTimeout(copyTimer);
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
<DownloadPrompt bind:this={downloadPrompt} onRequested={() => {
  saveRequested = true;
  statusOverride = "Download requested. Check your Downloads folder.";
}} />

{#snippet replayButton()}
  <button type="button" class="tour-trigger" data-tour-control bind:this={tourTrigger} on:click={toggleWorkshopTour}>
    {tourActive ? "End tour" : "Replay tour"}
  </button>
{/snippet}

{#snippet partDownloadAction()}
  {#if modelDownload}
    <a class="export-action" href={modelDownload.url} download={modelDownload.fileName} on:click={() => downloadPrompt.requestSave(modelDownload)}>
      {#if tapToSave && saveRequested}
        Save again
      {:else}
        {tapToSave ? "Tap to save" : "Save"} {downloadFormat}
      {/if}
    </a>
  {:else}
    <button type="button" class="export-action" disabled={!canDownload} on:click={handleDownload}>{isExporting ? "Preparing…" : activeProject.downloadLabel || "Download " + downloadFormat}</button>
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
  <header class="workshop-header" bind:offsetHeight={headerHeight}>
    <CreatorCard />
    <a class="manuals-link" href="/manuals" aria-label="Historical engine manuals">
      <svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" aria-hidden="true">
        <path d="M12 6Q7 3 2 5v14q5-2 10 1 5-3 10-1V5q-5-2-10 1v14"/>
      </svg>
      Manuals
    </a>
    {#if phoneLayout}{@render replayButton()}{/if}
  </header>

  <div class="workbar" bind:offsetHeight={workbarHeight} class:show-start-cue={startCue && !phoneLayout}>
    {#if designing && !phoneLayout}
      {@render partSelection()}
    {:else if calculating}
      <label class="tool-picker">Calculate a drive
        <select value={workspace} on:change={(event) => setWorkspace(event.currentTarget.value)}>
          <option value="flatBelt">Flat belt length</option>
          <option value="speed">Ice cream mixer</option>
          <option value="tractor">Tractor drive</option>
        </select>
      </label>
    {/if}
    <nav class="task-nav" aria-label="Workshop tools">
      <button aria-current={designing ? "page" : undefined} on:click={() => setWorkspace(projectCategoryForKey(projectKey))}>Part designer</button>
      <button aria-current={calculating ? "page" : undefined} on:click={() => setWorkspace(activeDrive)}>Drive calculators</button>
      <button aria-current={workspace === "hit-and-miss" ? "page" : undefined} on:click={() => setWorkspace("hit-and-miss")}>Hit &amp; Miss Engine Model</button>
      {#if !phoneLayout}{@render replayButton()}{/if}
    </nav>
    {#if designing && !phoneLayout}
      {@render partDownloadAction()}
    {/if}
  </div>
  {#if designing}
    <div class="app-shell" class:dxf-workspace={activeProject.exportType === "dxf"} class:stacked-designer={viewportWidth <= 900 || activeProject.exportType === "dxf"}>
      <ControlPanel
        project={activeProject}
        {projectKey}
        params={activeParams}
        {unit}
        {engine}
        {labelSpec}
        {wrapSettings}
        onWrapPreviewChange={handleWrapPreviewChange}
        showDxfDimensions={view.showDxfDimensions}
        {statusText}
        {statusVariant}
        {fieldIssue}
        {tourActive}
        canUndo={undoStack.length > 0}
        onUndo={undoEdit}
        {canDownload}
        onUnitChange={handleUnitChange}
        onFieldChange={handleFieldChange}
        onDxfDimensionsChange={(showDxfDimensions) => {
          view = { ...view, showDxfDimensions, zoom: 1 };
          updateDesignAddress();
          fitDxfPreviewAfterLayout(activeProject);
        }}
        onReset={handleReset}
      >
        {@render partDownloadAction()}
      </ControlPanel>

      <section class="preview-panel" aria-label={phoneLayout ? previewTitle : undefined}
        style:--preview-controls={`${headerHeight + workbarHeight + toolbarHeight + (previewLinks.length ? productHeight + 8 : 0)}px`}>
        {#snippet previewContent()}
          <div class="model-toolbar" bind:offsetHeight={toolbarHeight} class:show-start-cue={startCue && phoneLayout}>
            <div class="preview-tools">
              <Catalog projects={projectConfigs} active={projectKey} select={handleProjectChange} />
              {#if !tourActive}
                <button class="guide-toggle" type="button" bind:this={guideButton} aria-expanded={guideOpen}
                  aria-controls="part-guide" on:click={() => guideOpen = !guideOpen}>
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" aria-hidden="true">
                    <path d="M12 6Q7 3 2 5v14q5-2 10 1 5-3 10-1V5q-5-2-10 1Zm0 0v14" />
                  </svg>
                  How to use
                </button>
              {/if}
              <button type="button" disabled={blockingWarnings.length > 0} title="Copy this design with its settings" on:click={copyProjectLink}>{copyText}</button>
              <button type="button" class="expand-view" bind:this={expandButton} on:click={toggleExpanded}>
                {expanded ? "Close" : "⛶ Expand"}
              </button>
            </div>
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
            {#if !tourActive}
              <PartGuide {projectKey} project={activeProject} open={guideOpen} mobile={tapToSave}
                onClose={() => { guideOpen = false; guideButton?.focus({ preventScroll: true }); }} />
            {/if}
            {#if shareError}<p class="status warning" role="alert">{shareError}</p>{/if}
            {#if activeProject.previewParts}
              <div class="battery-view-picker">
                <label for="battery-view">View and export</label>
                <select id="battery-view" value={activeParams.part} on:change={(event) => handleFieldChange("part", event.currentTarget.value)}>
                  {#each Object.entries(activeProject.previewParts) as [part, label]}
                    <option value={part}>{phoneLayout && shortViews[part] || label}</option>
                  {/each}
                </select>
                <label for="wrapLabelDesign">Label design</label>
                <select id="wrapLabelDesign" value={wrapSettings.design}
                  title={includeWrap ? labelDesigns[wrapSettings.design].name + " · Included in ZIP with STL" : "No label · STL only"}
                  on:change={event => handleWrapPreviewChange({design: event.currentTarget.value, scan: undefined, showLabel: event.currentTarget.value !== "none"})}>
                  {#each Object.entries(labelDesigns) as [key, item]}
                    <option value={key}>{phoneLayout && shortWraps[key] || item.name}</option>
                  {/each}
                </select>
                <button type="button" class="battery-inside" on:click={() => handleFieldChange("part", activeParams.part === "cutaway" ? "assembly" : "cutaway")}>
                  {activeParams.part === "cutaway" ? (phoneLayout ? "Outside" : "Show assembled") : "See inside"}
                </button>
              </div>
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
          {#if tourActive}
            <button type="button" aria-label="Stay on this part" class="tour-preview" on:click={() => stopWorkshopTour()}>
              <img class:small-pulley={projectKey === "flatBeltPulley" && activeParams.diameter === 5}
                src={"./catalog/" + projectKey + ".webp"} alt={activeProject.label} />
            </button>
          {:else}
            <div class="preview-stage" class:shoppable={previewLinks.length > 0}>
              {#if previewLinks.length}
                <div class="model-products" bind:offsetHeight={productHeight}>
                  <strong>Click to purchase</strong>
                  {#each previewLinks as link (link.href)}
                    <a bind:this={productAnchors[link.product]} class:pointed={hoveredProduct === link.product}
                      href={link.href} target="_blank" rel="sponsored noopener noreferrer"
                      title={link.label} aria-label={"Shop " + link.label + " on Amazon (paid link)"}
                      on:click={() => track(projectKey, "affiliate", link.product)}>
                      {link.product === "Binding posts" ? "Posts" : link.product}
                    </a>
                  {/each}
                </div>
              {/if}
              <PreviewCanvas
                onResetView={resetPreviewView}
                {previewLinks}
                bind:hoveredProduct
                onShop={link => productAnchors[link.product]?.click()}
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
            </div>
            <MetricPills rows={metricRows} {projectKey} />
          {/if}
        {/snippet}
        {#if !expanded}{@render previewContent()}{/if}
        <dialog class="expanded-preview" bind:this={previewPanel} aria-label="Expanded preview"
          on:close={() => { expanded = false; tick().then(() => expandButton?.focus()); }}>
          {#if expanded}{@render previewContent()}{/if}
        </dialog>
      </section>
    </div>
  {/if}

  <div class="calculator-shell" hidden={workspace !== "flatBelt"}>
    {#if beltOpened}<FlatBeltCalculator active={workspace === "flatBelt"} shared={linkedDrive.flatBelt} />{/if}
  </div>

  <div class="calculator-shell" hidden={workspace !== "speed"}>
    {#if speedOpened}<SpeedCalculatorPage mode="speed" shared={linkedDrive.speed} {phoneLayout} active={workspace === "speed" && !tourActive}
      tourReady={workspace === "speed" && tourActive ? drivePreviewReady : null} onDesign={designPulley} tourDriverDiameter={tourDiameter} />{/if}
  </div>

  <div class="calculator-shell" hidden={workspace !== "tractor"}>
    {#if tractorOpened}<SpeedCalculatorPage mode="tractor" shared={linkedDrive.tractor} {phoneLayout} active={workspace === "tractor" && !tourActive}
      tourReady={workspace === "tractor" && tourActive ? drivePreviewReady : null} onDesign={designPulley} />{/if}
  </div>

  {#if workspace === "hit-and-miss"}
    {#if tourActive}
      <button class="tour-preview engine-tour" type="button" on:click={() => stopWorkshopTour()}>
        <img src={motionEnabled ? "./catalog/gear-motion.webp" : "./catalog/gear.webp"} alt="Assembled hit-and-miss engine" />
      </button>
    {:else}
      <HitAndMissPage initialView={engineEntry} />
    {/if}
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
