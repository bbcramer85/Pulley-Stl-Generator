<script>
  import { onMount } from "svelte";
  import { recordVisit, subscribeSiteCounts } from "../site-counts.js";

  export let pageKey = null;

  let counts = null;
  let mounted = false;
  let activePage = null;
  let unsubscribe = () => {};
  const format = new Intl.NumberFormat("en-US");

  $: if (mounted && pageKey !== activePage) connectPage(pageKey);

  function connectPage(nextPage) {
    unsubscribe();
    activePage = nextPage;
    counts = null;
    if (!nextPage) return;
    unsubscribe = subscribeSiteCounts(nextPage, (nextCounts) => {
      counts = nextCounts;
    });
    void recordVisit(nextPage);
  }

  onMount(() => {
    mounted = true;
    return () => {
      mounted = false;
      unsubscribe();
    };
  });
</script>

<footer class="site-totals">
  {#if counts}
    <span>{format.format(counts.visits)} visits</span>
    <span>{format.format(counts.downloads)} downloads</span>
  {/if}
</footer>
