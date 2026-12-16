<script>
  import MeasurementInput from "./MeasurementInput.svelte";
  import {
    fieldUnitLabel,
    formatControlValue,
    getSelectOptionLabel,
    inputBounds,
    isLengthField,
    parseControlValue,
  } from "../state/control-utils.js";

  export let field;
  export let issue = "";
  export let value;
  export let unit;
  export let engine;
  export let active = true;
  export let onFieldChange = () => {};

  $: bounds = field?.type === "number" || !field?.type ? inputBounds(field, unit, engine) : null;
  $: displayValue = formatControlValue(value, field, unit, engine);
  $: unitLabel = fieldUnitLabel(field, unit, engine);
  $: hint = typeof field.hint === "function" ? field.hint(unit) : field.hint;

  function changeNumber(rawValue, typing) {
    const nextValue = parseControlValue(rawValue, field, unit, engine, value);
    onFieldChange(field.key, nextValue, typing);
  }

  function handleToggle(event) {
    const nextValue = parseControlValue(event.currentTarget.checked, field, unit, engine, value);
    onFieldChange(field.key, nextValue);
  }

  function handleSelect(event) {
    const nextValue = parseControlValue(event.currentTarget.value, field, unit, engine, value);
    onFieldChange(field.key, nextValue);
  }
</script>

<div class="field-container" class:invalid-field={issue}>
{#if field.segmented}
  <div class="field-options">
    <span class="field-label" id={field.key + "Label"}>
      <span>{field.label}</span>
      <span class="hint">{hint}</span>
    </span>
    <div class="segmented" role="radiogroup" aria-labelledby={field.key + "Label"}>
      {#each field.options as optionValue}
        <input
          id={field.key + "-" + optionValue}
          name={field.key}
          type="radio"
          value={optionValue}
          checked={value === optionValue}
          disabled={!active}
          on:change={handleSelect}
        />
        <label for={field.key + "-" + optionValue}>{getSelectOptionLabel(field, optionValue, engine)}</label>
      {/each}
    </div>
  </div>
{:else if bounds && (isLengthField(field) || field.step < 1)}
  <div class="field" class:field-inactive={!active}>
    <label class="field-label" for={field.key}>
      <span>{field.label}</span>
      <span class="hint">{hint}</span>
    </label>
    <MeasurementInput id={field.key} label={field.label} value={displayValue} min={bounds.min} max={bounds.max}
      unit={unitLabel} disabled={!active} onValue={changeNumber} />
  </div>
{:else}
<label
  class="field"
  class:lettering={field.type === "text"}
  class:field-select={field.type === "select"}
  class:field-inactive={!active}
  for={field.key}
  aria-disabled={!active}
>
  <span class="field-label">
    <span>{field.label}</span>
    <span class="hint">{hint}</span>
  </span>

  {#if field.type === "text"}
    <input type="text" id={field.key} value={value} maxlength={field.maxLength} placeholder={field.placeholder}
      disabled={!active} on:input={event => onFieldChange(field.key, event.currentTarget.value, true)} />
  {:else if field.type === "toggle"}
    <span class="checkbox-wrap">
      <input id={field.key} name={field.key} type="checkbox" checked={Boolean(value)} disabled={!active} on:change={handleToggle} />
      <span>Enable</span>
    </span>
  {:else if field.type === "select"}
    <span class="select-wrap">
      <select id={field.key} name={field.key} value={displayValue} disabled={!active} on:change={handleSelect}>
        {#each field.options as optionValue}
          <option value={optionValue}>{getSelectOptionLabel(field, optionValue, engine)}</option>
        {/each}
      </select>
    </span>
  {:else}
    <span class="number-wrap">
      <input
        id={field.key}
        name={field.key}
        type="number"
        inputmode="decimal"
        enterkeyhint="done"
        min={bounds.min}
        max={bounds.max}
        step={bounds.step}
        value={displayValue}
        disabled={!active}
        on:input={(event) => changeNumber(event.currentTarget.value, Boolean(event.inputType))}
        on:keydown={(event) => {
          if (event.key === "Enter") event.currentTarget.blur();
        }}
      />
      {#if unitLabel}
        <span class="unit">{unitLabel}</span>
      {/if}
    </span>
  {/if}
</label>
{/if}

{#if issue}<p class="field-error" role="alert">{issue}</p>{/if}
</div>

<style>
  .field.lettering { display: flex; flex-direction: column; align-items: stretch; gap: 5px; }
  .lettering .field-label { display: flex; justify-content: space-between; }
  input[type="text"] { width: 100%; min-width: 0; padding: 8px; border: 1px solid var(--line); border-radius: 6px; font-size: 1rem; color: inherit; }
  .field-container { display: contents; }
  .invalid-field :global(.field), .invalid-field :global(.field-options) { padding: 6px; border-left: 3px solid #aa3f21; background: #fff5f0; }
  .field-error { margin: 0; color: #91341e; font-size: .8rem; }
  .field-options {
    display: grid;
    gap: 6px;
  }

  .field-options .segmented {
    grid-template-columns: repeat(3, minmax(0, 1fr));
  }

  .field-options .segmented label {
    padding-inline: 4px;
    text-align: center;
  }

  .field-options .segmented input:focus-visible + label {
    outline: 2px solid var(--teal);
    outline-offset: -2px;
  }
</style>
