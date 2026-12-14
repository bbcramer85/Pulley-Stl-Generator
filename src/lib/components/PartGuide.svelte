<script>
  export let projectKey;
  export let project;
  export let mobile;
  export let open;
  export let onClose;

  import { instructions, pages } from "../guides.js";
  import Questions from "./Questions.svelte";

  $: guide = instructions(projectKey, mobile);
</script>

<section id="part-guide" hidden={!open} aria-label={project.label + " instructions"}>
  <header>
    <h3>{project.label}</h3>
    <button type="button" aria-label="Close instructions" on:click={onClose}>
      <svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.7" aria-hidden="true">
        <path d="m3 3 10 10M13 3 3 13" />
      </svg>
    </button>
  </header>
  <p class="about">{pages[projectKey].description}</p>
  <ol>
    {#each guide as [heading, text], i}
      <li>
        <span aria-hidden="true">{i + 1}</span>
        <div><strong>{heading}</strong><p>{text}</p></div>
      </li>
    {/each}
  </ol>
  {#key projectKey}<Questions pageKey={projectKey} />{/key}
</section>

<style>
  section {
    order: 2; flex: 1 0 100%; container-type: inline-size;
    border: 1px solid #c6dcd3; border-radius: 8px; background: #f2f8f5;
    color: #19332f; padding: 5px 13px 13px; margin: 2px 0 5px;
  }
  header { display: flex; align-items: center; justify-content: space-between; margin-bottom: 6px; }
  h3 { font-weight: 750; font-size: .97rem; }
  button { display: grid; place-items: center; width: 34px; height: 34px; margin-right: -7px; color: var(--teal-dark); border-radius: 5px; }
  button:hover { background: #d6ebe3; }
  .about { margin: 0 0 12px; }
  ol { display: grid; gap: 12px; }
  li { display: flex; align-items: flex-start; gap: 9px; font-size: .87rem; line-height: 1.4; }
  span { display: grid; place-items: center; flex: none; width: 21px; height: 21px; background: var(--teal-dark); color: white; border-radius: 50%; font-size: .75rem; font-weight: 700; }
  p { font-size: .82rem; color: #405653; margin-top: 2px; }
  @container (min-width: 590px) {
    ol { grid-template-columns: repeat(3, 1fr); gap: 18px; }
  }
  @media (min-width: 901px) {
    section { max-height: clamp(145px, 32dvh, 360px); overflow-y: auto; }
  }
  :global(.expanded-preview) section { max-height: 32dvh; overflow-y: auto; }
</style>
