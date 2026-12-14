<script>
  import { fineSteps } from "../workshop.js";
  export let id;
  export let label;
  export let value;
  export let min;
  export let max = undefined;
  export let unit = "";
  export let disabled = false;
  export let onValue = () => {};

  let input;
  $: increment = $fineSteps && unit !== "rpm" ? 0.01 : 0.125;

  function changeBy(delta) {
    const current = Number.isFinite(input.valueAsNumber) ? input.valueAsNumber : 0;
    const next = Number((current + delta).toFixed(12));
    input.valueAsNumber = Math.min(max ?? Infinity, Math.max(min, next));
    input.dispatchEvent(new Event("input", { bubbles: true }));
  }

  function handleKey(event) {
    if (event.key === "ArrowUp" || event.key === "ArrowDown") {
      event.preventDefault();
      changeBy(event.key === "ArrowUp" ? increment : -increment);
    } else if (event.key === "Enter") {
      input.blur();
    }
  }
</script>

<span class="measurement-input">
  <input bind:this={input} {id} name={id} type="number" inputmode="decimal" enterkeyhint="done"
    {min} {max} step="any" {disabled} bind:value on:input={(event) => onValue(event.currentTarget.value, Boolean(event.inputType))} on:keydown={handleKey} />
  {#if unit}<span class="measurement-unit">{unit}</span>{/if}
  <span class="step-buttons">
    <button type="button" aria-label={"Increase " + label} {disabled} on:click={() => changeBy(increment)}>▴</button>
    <button type="button" aria-label={"Decrease " + label} {disabled} on:click={() => changeBy(-increment)}>▾</button>
  </span>
</span>

<style>
  .measurement-input { display: flex; align-items: center; min-width: 0; border: 1px solid var(--line-strong); border-radius: 6px; background: #fbfcfc; }
  .measurement-input:focus-within { border-color: var(--teal); }
  .measurement-input input[type="number"] { flex: 1; width: 0; min-width: 0; min-height: 38px; padding: 4px; border: 0; border-radius: 5px; background: transparent; text-align: right; appearance: textfield; }
  input::-webkit-inner-spin-button, input::-webkit-outer-spin-button { appearance: none; margin: 0; }
  .measurement-unit { color: var(--muted); font-size: .72rem; padding-right: 4px; }
  .step-buttons { display: grid; align-self: stretch; border-left: 1px solid var(--line); }
  button { min-width: 24px; padding: 0 3px; color: var(--teal-dark); line-height: 1; }
  button:hover:enabled { background: #eaf2ec; }
</style>
