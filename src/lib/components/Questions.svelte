<script>
  import { questions } from "../guides.js";
  export let pageKey;
</script>

<details class="questions">
  <summary>Frequently asked questions</summary>
  {#each questions(pageKey) as [question, answer]}
    <details>
      <summary>{question}</summary>
      <p>{answer}</p>
    </details>
  {/each}
</details>

<style>
  .questions { border-top: 1px solid #c6dcd3; padding-top: 8px; margin-top: 12px; font-size: .83rem; }
  summary { display: list-item; color: var(--teal-dark); cursor: pointer; font-weight: 700; }
  details details { margin: 8px 0 0 8px; }
  p { color: #344c46; padding: 4px 0 4px 13px; line-height: 1.5; }
</style>
