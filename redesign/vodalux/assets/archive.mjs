const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const arrow='<svg class="icon arrow" width="20" height="20" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round"><path d="M4.5 12h14m-6-6 6 6-6 6"/></svg>';
export async function startArchive(root){
 const box=document.querySelector('[data-archive]'),kind=box.dataset.archive,search=document.querySelector('#archive-search'),grid=box.querySelector('.archive-grid'),pager=box.querySelector('.pagination'),report=box.querySelector('.search-count'),select=box.querySelector('.filter-select'),summary=select?.querySelector('summary'),buttons=[...(select?.querySelectorAll('[data-filter-value]')||[])];
 const all=await fetch(new URL(kind+'.json',import.meta.url)).then(r=>r.json());
 const params=new URLSearchParams(location.search);let page=Math.max(1,Number(params.get('page'))||1);
 let group=buttons.some(b=>b.dataset.filterValue===params.get('group'))?params.get('group')||'':'';
 const groupLabel=kind==='works'?'Все города':'Все категории';const pageSize=12;
 search.value=params.get('q')||'';
 function write(){
   const url=new URL(location.href);
   for(const [k,v] of [['q',search.value.trim()],['group',group],['page',page===1?'':String(page)]]){if(v)url.searchParams.set(k,v);else url.searchParams.delete(k);}
   history.replaceState(null,'',url);
 }
 const normalized=s=>s.toLocaleLowerCase('ru').replaceAll('ё','е').replace(/\s+/g,' ').trim();
 function show(){
  const q=normalized(search.value);
  const rows=all.filter(x=>(!group||x.g===group)&&(!q||normalized([x.t,x.m,x.g,x.k].join(' ')).includes(q)));
  const pages=Math.max(1,Math.ceil(rows.length/pageSize));page=Math.min(Math.max(1,Math.floor(page)),pages);
  const list=rows.slice((page-1)*pageSize,page*pageSize);
  grid.innerHTML=list.map(x=>{const href=esc(root+x.p);return '<article class="work-card" data-react>'+(x.i?'<a class="photo-link" aria-label="'+esc(x.t)+'" href="'+href+'"><img src="'+esc(root+x.i)+'" loading="lazy" decoding="async" alt="'+esc(x.t)+'"'+(x.w&&x.h?' width="'+x.w+'" height="'+x.h+'"':'')+'></a>':'')+'<div class="work-meta">'+esc(x.m)+'</div><a class="work-title" href="'+href+'">'+esc(x.t)+arrow+'</a></article>';}).join('');
  report.textContent=rows.length?'Найдено — '+rows.length+'. Показаны '+((page-1)*pageSize+1)+'–'+Math.min(rows.length,page*pageSize)+'.':'По этому запросу ничего не найдено.';
  if(!rows.length)grid.innerHTML='<div><p>Попробуйте другое название или сбросьте фильтры.</p><button type="button" class="quiet-button" data-reset>Сбросить фильтры</button></div>';
  pager.innerHTML=pages>1?'<button type="button" data-prev '+(page===1?'disabled':'')+'>Назад</button><span>Страница '+page+' из '+pages+'</span><button type="button" data-next '+(page===pages?'disabled':'')+'>Дальше</button>':'';
  if(summary){summary.querySelector('span').textContent=group||groupLabel;buttons.forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.filterValue===group)));}
 }
 const refresh=()=>{show();write();};
 search.addEventListener('input',()=>{page=1;refresh();});
 pager.addEventListener('click',e=>{if(e.target.matches('[data-next]'))page++;else if(e.target.matches('[data-prev]'))page--;else return;refresh();report.tabIndex=-1;report.focus({preventScroll:true});report.scrollIntoView({block:'start'});});
 grid.addEventListener('click',e=>{if(e.target.closest('[data-reset]')){group='';search.value='';page=1;refresh();search.focus();}});
 if(select){
  const list=select.querySelector('.select-list');
  function placeMenu(){if(!select.open)return;const r=summary.getBoundingClientRect();const down=innerHeight-r.bottom-10,up=r.top-document.querySelector('header').offsetHeight-10;const flip=down<185&&up>down;list.style.bottom=flip?'100%':'auto';list.style.top=flip?'auto':'100%';list.style.maxHeight=Math.max(66,Math.min(275,flip?up:down))+'px';}
  select.addEventListener('toggle',placeMenu);addEventListener('scroll',placeMenu,{passive:true});addEventListener('resize',placeMenu);
  select.addEventListener('click',e=>{const b=e.target.closest('[data-filter-value]');if(!b)return;group=b.dataset.filterValue;page=1;select.open=false;refresh();summary.focus({preventScroll:true});});
  document.addEventListener('click',e=>{if(select.open&&!select.contains(e.target))select.open=false;});
  select.addEventListener('keydown',e=>{if(e.key==='Escape'&&select.open){e.preventDefault();select.open=false;summary.focus();return;}
   if(!['ArrowDown','ArrowUp','Home','End'].includes(e.key))return;e.preventDefault();if(!select.open)select.open=true;placeMenu();
   const i=buttons.indexOf(document.activeElement),n=buttons.length;let index;
   if(e.key==='Home')index=0;else if(e.key==='End')index=n-1;else if(i<0)index=e.key==='ArrowUp'?n-1:0;else index=(i+(e.key==='ArrowUp'?-1:1)+n)%n;
   buttons[index]?.focus();
  });
 }
 show();
}

