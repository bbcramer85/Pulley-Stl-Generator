const query = document.querySelector("#query");
if (query) {
  const category = document.querySelector("#category");
  const normalize = s => s.toLowerCase().replace(/[^a-z0-9]/g, "");
  const entries = [...document.querySelectorAll("#shelf article")].map(card => ({
    card, text: normalize(card.textContent + card.dataset.topics)
  }));
  function filter() {
    const words = query.value.trim().split(/\s+/).map(normalize);
    let count = 0;
    for (const {card,text} of entries) {
      card.hidden = (category?.value && category.value !== card.dataset.category) ||
        !words.every(word => text.includes(word));
      if (!card.hidden) count++;
    }
    document.querySelector("#count").textContent = count + " available";
    document.querySelector("#empty").hidden = count !== 0;
  }
  query.addEventListener("input",filter);
  category?.addEventListener("change",filter);
  document.querySelector("#reset").onclick = () => {
    query.value = "";
    if (category) category.value = "";
    filter();
    query.focus();
  };
  window.addEventListener("pageshow",filter);
  document.querySelector(".search").hidden = false;
  filter();
}
const copy = document.querySelector("#copy");
if (copy && navigator.clipboard?.writeText) {
  copy.hidden = false;
  copy.onclick = async () => {
    const status = document.querySelector("#copied");
    try {
      await navigator.clipboard.writeText(document.querySelector("#cite").textContent);
      status.textContent = "Copied";
    } catch {
      status.textContent = "Select and copy the reference above.";
    }
  };
}
