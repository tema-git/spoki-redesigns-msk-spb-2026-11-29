(async () => {
  const results = document.querySelector("#catalog-results");
  const count = document.querySelector("#catalog-count");
  const search = document.querySelector("#catalog-search");
  const more = document.querySelector("#catalog-more");
  const tabs = [...document.querySelectorAll("[data-mode]")];
  let catalog;
  try {
    const response = await fetch("assets/catalog.json");
    if (!response.ok) throw Error();
    catalog = await response.json();
  } catch {
    const a = document.createElement("a"); a.href = "https://agro-mash.ru/lin.htm"; a.textContent = "Открыть каталог производителя";
    results.append(a); return;
  }
  let mode = "lines", shown = 12;
  function normalized(s) { return s.toLocaleLowerCase("ru").replaceAll("ё","е"); }
  function render() {
    const words = normalized(search.value.trim()).split(/\s+/).filter(Boolean);
    const matches = catalog[mode].filter(item => {
      const text = normalized(item.name + " " + (item.summary || ""));
      return words.every(w => text.includes(w));
    });
    const fragment = document.createDocumentFragment();
    for (const item of matches.slice(0,shown)) {
      if (mode === "all") {
        const a = document.createElement("a"); a.className = "directory-row"; a.href = item.url; a.textContent = item.name;
        a.insertAdjacentHTML("beforeend",'<svg class="icon arrow" aria-hidden="true"><use href="assets/icons.svg#arrow"/></svg>');
        fragment.append(a); continue;
      }
      const details = document.createElement("details"); details.className = "line-details";
      const summary = document.createElement("summary"); summary.textContent = item.name;
      summary.insertAdjacentHTML("beforeend",'<svg class="icon" aria-hidden="true"><use href="assets/icons.svg#fold"/></svg>');
      const inner = document.createElement("div"); inner.className="line-details-inner";
      if (item.image) {
        const imageButton = document.createElement("button"); imageButton.type="button";imageButton.className="zoomable";
        imageButton.dataset.photo=item.image;imageButton.dataset.caption=item.name;
        imageButton.setAttribute("aria-label","Увеличить схему. "+item.name);
        const img=document.createElement("img");img.src=item.image;img.alt=item.name;img.width=item.w;img.height=item.h;img.loading="lazy";
        imageButton.append(img); inner.append(imageButton);
      }
      const body = document.createElement("div");
      if (item.summary && item.summary !== item.name) {
        const p = document.createElement("p");p.textContent=item.summary;body.append(p);
      }
      const a=document.createElement("a");a.className="text-link";a.href=item.local||item.url;a.textContent=item.local?"Посмотреть комплектацию":"Карточка производителя";
      a.insertAdjacentHTML("beforeend",'<svg class="icon arrow" aria-hidden="true"><use href="assets/icons.svg#arrow"/></svg>');
      body.append(a);inner.append(body);details.append(summary,inner);fragment.append(details);
    }
    results.replaceChildren(fragment);
    count.textContent = matches.length ? "Показано " + Math.min(shown,matches.length) + " из " + matches.length : "По такому запросу ничего не найдено. Попробуйте название продукта или аппарата.";
    more.hidden = shown >= matches.length;
  }
  tabs.forEach(btn=>btn.addEventListener("click", () => {
    mode=btn.dataset.mode;shown=12;tabs.forEach(b=>b.setAttribute("aria-pressed",String(b===btn)));render();
  }));
  search.addEventListener("input",()=>{shown=12;render();});
  more.addEventListener("click",()=>{const previous=shown;shown+=12;render();const entry=results.children[previous];(entry?.querySelector("summary")||entry)?.focus({preventScroll:true});});
  render();
})();

