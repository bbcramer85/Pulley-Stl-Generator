<script>
  import { instructions, pages } from "../guides.js";
  import Questions from "./Questions.svelte";
  export let pageKey;
</script>

<details class="tool-guide">
  <summary>How to use</summary>
  <p>{pages[pageKey].description}</p>
  <ol>
    {#each instructions(pageKey) as [title, text]}
      <li><strong>{title}</strong> {text}</li>
    {/each}
  </ol>
  <Questions {pageKey} />
</details>

<style>
  .tool-guide { font-size: .84rem; padding: 6px 0; color: #294440; line-height: 1.5; }
  summary { display: list-item; color: var(--teal-dark); cursor: pointer; font-weight: 700; }
  ol { padding-left: 1.3em; list-style: decimal; }
  p, li { margin-top: 7px; }
  strong { display: block; }
</style>
