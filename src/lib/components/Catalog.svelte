<script>
  import { projectKeysByCategory } from "../projects.js";
  import { projectLinks } from "../workshop.js";
  export let projects;
  export let active;
  export let select;
  let dialog;
</script>

<button class="browse" type="button" on:click={() => dialog.showModal()} aria-haspopup="dialog">
  <span aria-hidden="true">▦</span> Catalog
</button>
<dialog bind:this={dialog} aria-label="Parts catalog">
  <header><h2>Parts catalog</h2><button type="button" on:click={() => dialog.close()}>Close</button></header>
  {#each Object.entries(projectKeysByCategory) as [category, keys]}
    <h3>{category === "models" ? "3D printable parts · STL" : "Gasket drawings · DXF"}</h3>
    <div class="tiles">
      {#each keys as key}
        <a href={"/" + projectLinks[key]} aria-current={key === active ? "page" : undefined}
          on:click={(event) => {
            if (event.ctrlKey || event.metaKey || event.shiftKey) return;
            event.preventDefault();
            dialog.close();
            select(key);
          }}>
          <img loading="lazy" src={"./catalog/" + key + ".webp"} alt="" />
          {projects[key].label}
        </a>
      {/each}
    </div>
  {/each}
</dialog>
<style>
  button, a { color: var(--teal-dark); font-size: .82rem; font-weight: 700; }
  .browse { display: inline-flex; align-items: center; gap: 5px; min-height: 32px; }
  .browse span { font-size: 1.2rem; line-height: 1; }
  dialog { width: min(820px, 94vw); max-height: 88dvh; padding: 0 16px 16px; border: 0; border-radius: 12px; color: inherit; background: #fff; }
  dialog::backdrop { background: rgb(13 38 33 / 65%); }
  header { display: flex; justify-content: space-between; align-items: center; position: sticky; top: 0; background: white; padding: 12px 0; border-bottom: 1px solid var(--line); }
  h2 { font-size: 1.1rem; font-weight: 750; }
  h3 { margin: 14px 0 8px; font-size: .9rem; font-weight: 700; }
  .tiles { display: grid; gap: 9px; grid-template-columns: repeat(auto-fit,minmax(min(126px,42%),1fr)); }
  a { display: grid; align-content: start; gap: 6px; border: 1px solid var(--line); border-radius: 7px; padding-bottom: 8px; overflow: hidden; text-align: center; }
  a:hover, a[aria-current] { border-color: var(--teal-dark); background: #e4f2ec; }
  img { width: 100%; height: 110px; object-fit: contain; background: #edf2f0; }
</style>
