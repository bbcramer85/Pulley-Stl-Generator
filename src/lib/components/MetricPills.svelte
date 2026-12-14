<script>
  export let rows = [];
  export let projectKey;
  const priority = {
    sprocket: ["Chain", "Teeth", "Bore"],
    headGasket: ["OD", "Bore", "Bolt holes"],
    miadyDryCellBattery: ["Rim diameter", "Overall height", "Integral floor"],
  };
  $: ordered = rows.filter(([name]) => !["File", "Triangles", "Entities"].includes(name));
  $: names = priority[projectKey] ?? [];
  $: summary = [...ordered].sort(([a], [b]) => Number(names.includes(b)) - Number(names.includes(a))).slice(0, 3);
</script>

<div class="metrics" aria-label="Current model measurements">
  {#each rows as row}<span class="desktop-value">{row[0]}: {row[1]}</span>{/each}
  {#key projectKey}
    <div class="compact-values">
      {#each summary as row}<div>{row[0]}<strong>{row[1]}</strong></div>{/each}
    </div>
    <details>
      <summary>All dimensions</summary>
      {#each rows as row}<div class="measure-row"><b>{row[0]}</b> {row[1]}</div>{/each}
    </details>
  {/key}
</div>

<style>
  .compact-values, details { display: none; }
  @media(max-width: 900px) {
    :global(.workshop .app-shell) .metrics { display: block; overflow: visible; white-space: normal; max-height: none; }
    :global(.workshop .app-shell) .metrics .desktop-value { display: none; }
    .compact-values { display: grid; grid-template-columns: repeat(3,minmax(0,1fr)); gap: 6px; padding-top: 5px; color: var(--muted); font-size: .72rem; }
    strong { display: block; color: var(--ink); font-size: .83rem; }
    details { display: block; font-size: .78rem; color: var(--teal-dark); }
    summary { cursor: pointer; padding: 6px 0; font-weight: 650; }
    .measure-row { padding: 6px 0; border-top: 1px solid var(--line); overflow-wrap: anywhere; }
    b { margin-right: 6px; color: var(--ink); }
  }
</style>
