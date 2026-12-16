<script>
  import { defaultBelt } from "../flat-belt.js";
  import { sharePath } from "../share.js";
  import { fineSteps, track } from "../workshop.js";
  import AffiliateCards from "./AffiliateCards.svelte";
  import ControlField from "./ControlField.svelte";
  import WrapLabelPanel from "./WrapLabelPanel.svelte";
  import { isFieldActive } from "../state/control-utils.js";

  export let project;
  export let children;
  export let canUndo;
  export let onUndo;
  export let tourActive;
  export let canDownload;
  export let fieldIssue;
  export let projectKey;
  export let params;
  export let unit;
  export let engine;
  export let labelSpec = null;
  export let wrapSettings;
  export let onWrapPreviewChange = () => {};
  export let showDxfDimensions = false;
  export let statusText = "Ready to export.";
  export let statusVariant = "";
  export let onUnitChange = () => {};
  export let onFieldChange = () => {};
  export let onDxfDimensionsChange = () => {};
  export let onReset = () => {};

  // Keep the shaft size beside the primary dimensions without duplicating inputs.
  $: groups = mainDimensionsFirst(project.controlGroups);
  function mainDimensionsFirst(groups) {
    const shaft = groups.flatMap(group => group.fields).find(field => field.key === "shaftDiameter");
    if (!shaft) return groups;
    return groups.map((group, index) => index === 0
      ? { ...group, title: group.title + " and shaft", fields: [...group.fields, shaft] }
      : { ...group, fields: group.fields.filter(field => field !== shaft) });
  }
  $: isDxf = project.exportType === "dxf";
  $: batteryFirst = projectKey === "miadyDryCellBattery";
  $: hardwareLinks = project.hardwareLinks?.(params);

</script>

{#snippet settingsHeading()}
  <div class="settings-heading">
    <h2>Part settings</h2>
    <button class="undo-edit" type="button" disabled={!canUndo} on:click={onUndo}>Undo</button>
    <button type="button" on:click={onReset}>Reset</button>
  </div>
  <p class={`status ${statusVariant}`.trim()} role="status">{statusText}</p>
{/snippet}

{#snippet unitControls()}
    <fieldset>
      <legend class="sr-only">Units</legend>
      <div class="field">
        <span class="field-label">Dimension units</span>
        <span class="segmented" role="radiogroup" aria-label="Dimension units">
          <input id="unitIn" name="unit" type="radio" value="in" checked={unit === "in"} on:change={() => onUnitChange("in")} />
          <label for="unitIn">Inch</label>
          <input id="unitMm" name="unit" type="radio" value="mm" checked={unit === "mm"} on:change={() => onUnitChange("mm")} />
          <label for="unitMm">Metric</label>
        </span>
      </div>

      <label class="fine-steps"><input type="checkbox" bind:checked={$fineSteps} /> Fine adjustment · 0.01 {unit}</label>
      {#if isDxf}
        <label class="field" for="dxfDimensionsTop">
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
{/snippet}

<aside class="control-panel">
  {#if !batteryFirst}{@render settingsHeading()}{/if}
  <form class="controls" on:submit|preventDefault>

    {#key projectKey}
      {#each groups as group, index}
        <details class="setting-group" open={index === 0 || group.open === true || group.fields.some(field => field.key === fieldIssue?.key)}>
          <summary>{group.title}</summary>
          <div class="setting-fields">
            {#each group.fields as field}
              <ControlField
                {field}
                issue={fieldIssue?.key === field.key ? fieldIssue.message : ""}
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
          </div>
        </details>
        {#if index === 0}
          {#if batteryFirst}
            {#if wrapSettings.design !== "none"}
              <label class="label-preview-toggle">
                <input type="checkbox" checked={wrapSettings.showLabel}
                  on:change={event => onWrapPreviewChange({showLabel: event.currentTarget.checked})} />
                Show label on case
              </label>
            {/if}
            {@render settingsHeading()}
          {/if}
          {#if projectKey === "flatBeltPulley" && params.diameter > 0 && !tourActive}
            <a class="belt-link" href={sharePath("flatBelt", { ...defaultBelt, driver: params.diameter, unit })}>
              Calculate belt length with this driver →
            </a>
          {/if}
          {@render unitControls()}
        {/if}
      {/each}
    {/key}
  </form>

  {#if !tourActive}
    {#if project.labelSpec}
      <WrapLabelPanel {projectKey} {unit} {canDownload} {project} {params} {engine} settings={wrapSettings} spec={labelSpec} onPreviewChange={onWrapPreviewChange} />
    {/if}

    {#if hardwareLinks}
      <section class="hardware-links" aria-label="Battery case hardware">
        <h2>Battery case hardware</h2>
        <p>As an Amazon Associate I earn from qualifying purchases.</p>
        <ul>
          {#each hardwareLinks as link (link.href)}
            <li>
              <a class="affiliate-card" on:click={() => track(projectKey, "affiliate", link.product)} href={link.href} target="_blank" rel="sponsored noopener noreferrer">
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
    {:else if projectKey === "flywheel"}
      <h2 class="supplies-title">Printing your display</h2>
      <p class="status">{params.deskBase ? "Choose Both for two separate STL files or download either part alone. Print the wheel on its back and the stand flat with the slot facing up." : "Print flat with the lettering facing up."} For a two-tone finish, change filament above the rim. Preview colors aren’t stored in STL files.</p>
    {:else}
      <h2 class="supplies-title">Supplies for {project.label}</h2>
      <AffiliateCards {params} {engine} {projectKey} exportType={project.exportType || "stl"} />
    {/if}

    {#if project.buildGuideUrl}
      <p class="status"><a href={project.buildGuideUrl} target="_blank" rel="noopener"><u>Print and wiring guide</u></a></p>
    {/if}
    {@render children?.()}
  {/if}
</aside>

<style>
  .belt-link { display:block; font-size:.87rem; padding-block:10px; font-weight:650; color:var(--teal-dark); }
  .belt-link:hover { text-decoration:underline; }
  .label-preview-toggle {
    padding-block: 10px;
    border-top: 1px solid var(--line);
    display: flex;
    gap: 8px;
    align-items: center;
    font-size: .85rem;
    font-weight: 700;
    min-height: 32px;
  }
  .label-preview-toggle input { accent-color: var(--teal); }

  .supplies-title { font-weight: 700; font-size: .95rem; }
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
