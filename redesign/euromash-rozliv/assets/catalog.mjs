const grid=document.querySelector('.catalog-grid');
const rows=Array.from(grid.querySelectorAll('[data-model]'));
const search=document.querySelector('#catalog-search'),more=document.querySelector('[data-more]');
const empty=document.querySelector('.no-results'),clear=document.querySelector('[data-clear-filters]');
const status=document.querySelector('[data-catalog-status]'),facets=document.querySelector('.facets');
const filters=Array.from(document.querySelectorAll('[data-filter]'));
const groupURL=new URL('./groups.json',import.meta.url);
const catalog=await fetch(groupURL).then(r=>{if(!r.ok)throw new Error('Справочник каталога недоступен');return r.json();});
let selected='',limit=12;
function normalize(s){return s.toLocaleLowerCase('ru').replace(/ё/g,'е').replace(/[^a-zа-я0-9]+/g,' ').trim();}
const data=rows.map(el=>({el,search:normalize(el.dataset.search),groups:new Set(el.dataset.groups.split(' '))}));
function paint(){
  const g=catalog[selected],terms=normalize(search.value).split(' ').filter(Boolean);
  let total=0;
  for(const row of data){
    const match=(!g||row.groups.has(String(g.n)))&&terms.every(term=>row.search.includes(term));
    if(match)total++;
    row.el.hidden=!match||total>limit;
  }
  status.textContent=(g?g.title+' · ':'')+'Найдено позиций — '+total;
  empty.hidden=!!total;more.hidden=total<=limit;clear.hidden=!selected&&!search.value;
  more.textContent='Показать ещё '+Math.min(12,Math.max(0,total-limit));
  filters.forEach(a=>{if(a.dataset.filter===selected)a.setAttribute('aria-current','true');else a.removeAttribute('aria-current');});
}
function remember(){
  const url=new URL(location.href);
  if(selected)url.searchParams.set('group',selected);else url.searchParams.delete('group');
  if(search.value.trim())url.searchParams.set('q',search.value.trim());else url.searchParams.delete('q');
  history.replaceState({catalogLimit:limit},'',url);
}
function restore(){
  const url=new URL(location.href);selected=url.searchParams.get('group')||'';
  if(!Object.hasOwn(catalog,selected))selected='';
  search.value=url.searchParams.get('q')||'';
  limit=Number(history.state?.catalogLimit)||12;paint();
}
filters.forEach(a=>a.addEventListener('click',e=>{
  if(e.metaKey||e.ctrlKey||e.shiftKey||e.altKey)return;
  e.preventDefault();selected=a.dataset.filter;limit=12;paint();remember();
  if(facets.contains(a)){facets.open=false;facets.querySelector('summary').focus({preventScroll:true});}
}));
search.addEventListener('input',()=>{limit=12;paint();remember();});
clear.addEventListener('click',()=>{selected='';search.value='';limit=12;paint();remember();search.focus();});
more.addEventListener('click',()=>{
  const last=data.filter(x=>!x.el.hidden).length;limit+=12;paint();remember();
  const next=data.filter(x=>!x.el.hidden)[last];
  if(next)next.el.querySelector('h3 a').focus({preventScroll:true});
});
facets.addEventListener('keydown',e=>{if(e.key==='Escape'&&facets.open){facets.open=false;facets.querySelector('summary').focus();}});
window.addEventListener('popstate',restore);restore();
