<script>
  import { track } from "../workshop.js";
  import { affiliateCardsFor } from "../affiliates.js";

  export let projectKey;
  export let params;
  export let engine;
  export let exportType = "stl";

  $: cards = affiliateCardsFor(projectKey, exportType, params, engine);
</script>

<p class="hint">As an Amazon Associate I earn from qualifying purchases.</p>
{#each cards as card}
  <a class="affiliate-card" href={card.href} target="_blank" rel="sponsored noopener noreferrer" on:click={() => track(projectKey, "affiliate", card.product ?? card.text)} aria-label={card.aria}>
    <img loading="lazy" src={card.image} alt={card.alt} />
    <span>{card.text}</span>
  </a>
{/each}
