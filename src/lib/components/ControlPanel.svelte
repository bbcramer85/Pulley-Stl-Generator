<script>
  import AffiliateCards from "./AffiliateCards.svelte";
  import ControlField from "./ControlField.svelte";
  import CreatorCard from "./CreatorCard.svelte";
  import WrapLabelPanel from "./WrapLabelPanel.svelte";
  import { isFieldActive } from "../state/control-utils.js";
  import { recordDownload } from "../site-counts.js";

  export let project;
  export let projectKey;
  export let params;
  export let unit;
  export let engine;
  export let labelSpec = null;
  export let onWrapPreviewChange = () => {};
  export let showDxfDimensions = false;
  export let statusText = "Ready to export.";
  export let statusVariant = "";
  export let canDownload = false;
  export let modelDownload = null;
  export let onUnitChange = () => {};
  export let onFieldChange = () => {};
  export let onDxfDimensionsChange = () => {};
  export let onDownload = () => {};
  export let onReset = () => {};

  $: isDxf = project.exportType === "dxf";
  $: hardwareLinks = project.hardwareLinks?.(params);

  function dxfToggle(id) {
    return id;
  }
</script>

<aside class="control-panel">
  <CreatorCard />

  <div class="title-block">
    <h1>{project.label}</h1>
  </div>

  <form class="controls" on:submit|preventDefault>
    <fieldset>
      <legend>Units</legend>
      <div class="field">
        <span class="field-label">
          <span>Dimension units</span>
          <span class="hint">display units for editable dimensions</span>
        </span>
        <span class="segmented" role="radiogroup" aria-label="Dimension units">
          <input id="unitIn" name="unit" type="radio" value="in" checked={unit === "in"} on:change={() => onUnitChange("in")} />
          <label for="unitIn">Inch</label>
          <input id="unitMm" name="unit" type="radio" value="mm" checked={unit === "mm"} on:change={() => onUnitChange("mm")} />
          <label for="unitMm">Metric</label>
        </span>
      </div>

      {#if isDxf}
        <label class="field" for={dxfToggle("dxfDimensionsTop")}>
          <span class="field-label">
            <span>DXF dimensions</span>
            <span class="hint">show dimension callouts in preview</span>
          </span>
          <span class="checkbox-wrap">
            <input
              id="dxfDimensionsTop"
              name="dxfDimensionsTop"
              type="checkbox"
              checked={showDxfDimensions}
              on:change={(event) => onDxfDimensionsChange(event.currentTarget.checked)}
            />
            <span>Show</span>
          </span>
        </label>
      {/if}
    </fieldset>

    {#each project.controlGroups as group}
      <fieldset>
        <legend>{group.title}</legend>
        {#each group.fields as field}
          <ControlField
            {field}
            value={params[field.key]}
            {unit}
            {engine}
            active={isFieldActive(field, params)}
            {onFieldChange}
          />
        {/each}

        {#if group.title === "Spokes" && "spokeStyle" in params}
          <div class="field">
            <span class="field-label">
              <span>Spoke style</span>
              <span class="hint">straight or swept between hub and rim</span>
            </span>
            <span class="segmented" role="radiogroup" aria-label="Spoke style">
              <input
                id="styleStraight"
                name="spokeStyle"
                type="radio"
                value="straight"
                checked={params.spokeStyle === "straight"}
                on:change={() => onFieldChange("spokeStyle", "straight")}
              />
              <label for="styleStraight">Straight</label>
              <input
                id="styleCurved"
                name="spokeStyle"
                type="radio"
                value="curved"
                checked={params.spokeStyle === "curved"}
                on:change={() => onFieldChange("spokeStyle", "curved")}
              />
              <label for="styleCurved">Curved</label>
            </span>
          </div>
        {/if}
      </fieldset>
    {/each}

    {#if isDxf}
      <fieldset>
        <label class="field" for={dxfToggle("dxfDimensionsBottom")}>
          <span class="field-label">
            <span>DXF dimensions</span>
            <span class="hint">show dimension callouts in preview</span>
          </span>
          <span class="checkbox-wrap">
            <input
              id="dxfDimensionsBottom"
              name="dxfDimensionsBottom"
              type="checkbox"
              checked={showDxfDimensions}
              on:change={(event) => onDxfDimensionsChange(event.currentTarget.checked)}
            />
            <span>Show</span>
          </span>
        </label>
      </fieldset>
    {/if}
  </form>

  {#if project.labelSpec}
    <WrapLabelPanel {projectKey} spec={labelSpec} onPreviewChange={onWrapPreviewChange} />
  {/if}

  {#if hardwareLinks}
    <section class="hardware-links" aria-label="Battery case hardware">
      <h2>Battery case hardware</h2>
      <p>As an Amazon Associate I earn from qualifying purchases.</p>
      <ul>
        {#each hardwareLinks as link (link.href)}
          <li>
            <a class="affiliate-card" href={link.href} target="_blank" rel="sponsored noopener noreferrer">
              <img src={link.image} alt="" width="96" height="76" loading="lazy" />
              <span class="hardware-copy">
                {link.label}
                <small>Shop on Amazon (paid link)</small>
              </span>
            </a>
          </li>
        {/each}
      </ul>
    </section>
  {:else}
    <AffiliateCards {projectKey} exportType={project.exportType || "stl"} />
  {/if}

  <div class="actions">
    {#if modelDownload}
      <a class="primary-action save-file" href={modelDownload.url} download={modelDownload.fileName} on:click={() => recordDownload(modelDownload.pageKey)}>
        Save {isDxf ? "DXF" : "STL"}
      </a>
    {:else}
      <button class="primary-action" type="button" disabled={!canDownload} on:click={onDownload}>
        {project.downloadLabel || "Download STL"}
      </button>
    {/if}
    <button class="secondary-action" type="button" on:click={onReset}>Reset</button>
  </div>

  <p class={`status ${statusVariant}`.trim()} role="status">{statusText}</p>
  {#if project.buildGuideUrl}
    <p class="status"><a href={project.buildGuideUrl} target="_blank" rel="noopener"><u>Print and wiring guide</u></a></p>
  {/if}
</aside>

<style>
  .hardware-links {
    display: grid;
    gap: 6px;
    padding-block: 12px;
    border-top: 1px solid var(--line);
  }

  .hardware-links h2,
  .hardware-links p,
  .hardware-links ul {
    margin: 0;
  }

  .hardware-links h2 {
    font-size: 0.95rem;
  }

  .hardware-links p,
  .hardware-links small {
    color: var(--muted);
    font-size: 0.8rem;
  }

  .hardware-links ul {
    display: grid;
    list-style: none;
    gap: 8px;
    padding: 0;
  }

  .hardware-links .affiliate-card {
    grid-template-columns: 96px minmax(0, 1fr);
    align-items: center;
    gap: 12px;
  }

  .hardware-links img {
    width: 96px;
    height: 76px;
    object-fit: contain;
  }

  .hardware-copy {
    display: grid;
    gap: 4px;
  }

  .hardware-copy small {
    font-weight: 500;
  }
</style>
