(async () => {
  const grid=document.querySelector("#gallery-grid"), count=document.querySelector("#gallery-count");
  const buttons=[...document.querySelectorAll("[data-group]")], more=document.querySelector("#gallery-more");
  const groups=buttons.map(x=>x.dataset.group), requested=new URLSearchParams(location.search).get("group");
  let group=groups.includes(requested)?requested:"plant", shown=0, data;
  try {
    const res=await fetch("assets/gallery.json");if(!res.ok)throw Error();
    data=await res.json();
  } catch {
    const a=document.createElement("a");a.href="https://agro-mash.ru/KONTAKTY.html";a.textContent="Открыть заводскую галерею";grid.append(a);return;
  }
  function appendPage() {
    const records=data.filter(i=>i.group===group);
    const batch=records.slice(shown,shown+18);
    const fragment=document.createDocumentFragment();
    for(const record of batch){
      const figure=document.createElement("figure");figure.className="gallery-tile";
      const button=document.createElement("button");button.type="button";button.className="zoomable";button.dataset.photo=record.file;
      button.dataset.caption=record.name;button.setAttribute("aria-label","Увеличить изображение. "+record.name);
      const img=document.createElement("img");img.src=record.file;img.width=record.w;img.height=record.h;img.alt=record.name;img.loading="lazy";img.decoding="async";
      button.append(img);button.insertAdjacentHTML("beforeend",'<span class="zoom-symbol"><svg class="icon" aria-hidden="true"><use href="assets/icons.svg#zoom"/></svg></span>');
      const caption=document.createElement("figcaption");caption.textContent=record.name;figure.append(button,caption);fragment.append(figure);
    }
    grid.append(fragment);shown+=batch.length;more.hidden=shown>=records.length;
    count.textContent="Показано "+shown+" из "+records.length;
  }
  function select(){
    buttons.forEach(btn=>btn.setAttribute("aria-pressed",String(btn.dataset.group===group)));
    shown=0;grid.replaceChildren();appendPage();
  }
  buttons.forEach(btn=>btn.addEventListener("click",()=>{group=btn.dataset.group;select();}));
  more.addEventListener("click",()=>{const previous=shown;appendPage();grid.children[previous]?.querySelector("button").focus({preventScroll:true});});
  select();
})();

