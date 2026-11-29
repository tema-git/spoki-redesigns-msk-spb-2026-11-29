import {$,esc,link,catURL,itemURL,photo,price,json,emptyError,arrow} from './common.mjs';
const params=new URLSearchParams(location.search),container=$('#catalog-content');
const query=(params.get('q')||'').trim().slice(0,150),group=params.get('group')||'',sub=params.get('sub')||'';
const pageSize=24, normalize=s=>s.toLocaleLowerCase('ru').replaceAll('ё','е').replace(/[\s-]+/g,' ').trim();
const pageArgs=(p={})=>Object.fromEntries(Object.entries({group,sub,q:query,...p}).filter(([,v])=>v!==''&&v!=null));
$('#search-term').value=query;
$('#catalog-search').addEventListener('submit',e=>{e.preventDefault();const q=$('#search-term').value.trim();location.href=catURL(q?{q}:{});});
const descriptions={
 'tribunyi':'Стационарные, мобильные, шарнирные и телескопические трибуны. Фабрика изготавливает секции под параметры объекта, в том числе с подиумом, навесом и деревянными сиденьями.',
 'legkaya-atletika':'Оборудование для бега, прыжков и метаний, разметка дорожек и принадлежности для соревнований.',
 'komplektacziya-oborudovanie-legkoatleticheskix-stadionov':'Типовое предложение для стадиона по дисциплинам. Для каждой позиции приведены артикул и доступные характеристики.',
 'basketbol':'Стойки и фермы, щиты, кольца и их комплектующие для залов и открытых площадок.',
 'sistemyi-podema-flagov-mobilnyie':'Условия изготовления и комплектацию мобильной системы подъёма флагов можно уточнить в отделе продаж.'
};
function related(groups,id){
 const stack=[id],seen=new Set();
 while(stack.length){const key=stack.pop();if(!key||seen.has(key))continue;seen.add(key);const cat=groups[key];if(cat)stack.push(...(cat.children||[]),...Object.keys(groups).filter(x=>groups[x].p===key));}
 return seen;
}
function sectionEntries(groups,items,id){
 const family=related(groups,id),explicit=new Set();
 for(const c of family)groups[c]?.links?.forEach(i=>explicit.add(i));
 return items.filter(p=>family.has(p.g)||p.s.some(c=>family.has(c))||explicit.has(p.id));
}
function tile(cat,media,key,count){
 return '<a class="group-card react" href="'+esc(catURL({group:key}))+'">'+(cat.im?'<div class="prodpic">'+photo(cat.im,media,cat.t)+'</div>':'')+'<strong>'+esc(cat.t)+'</strong>'+(count?'<p>Позиций: '+count+'</p>':'')+'</a>';
}
function product(p,media) {
 return '<a class="product-card react" href="'+esc(itemURL(p.id))+'">'+(p.im?'<div class="prodpic">'+photo(p.im,media,p.t)+'</div>':'')+'<span class="sku">'+esc(p.sku)+'</span><strong>'+esc(p.t)+'</strong><p>'+(p.v?'Прайс: <span class="stock-price">'+price(p.v)+(p.id==='3405'?' за место':'')+'</span>':'Цена по запросу')+'</p></a>';
}
function paginate(page,total){
 const max=Math.ceil(total/pageSize);
 if(max<=1)return '';
 return '<nav class="pagination" aria-label="Страницы каталога">'+(page>1?link(catURL(pageArgs({page:page-1})),'Предыдущая','btn outline'):'')+'<span class="num">Страница '+page+' из '+max+'</span>'+(page<max?link(catURL(pageArgs({page:page+1})),'Следующая','btn outline'):'')+'</nav>';
}
function render(data){
 const {groups,items,media,roots}=data, grp=Object.hasOwn(groups,group)?groups[group]:null;
 const selectSub=grp&&Object.hasOwn(groups,sub)&&related(groups,group).has(sub)?sub:'';
 let out='',filtered=grp?sectionEntries(groups,items,selectSub||group):items;
 if(group&&!grp){
  $('#catalog-title').textContent='Раздел не найден';container.innerHTML=link('catalog.html','Все направления','btn blue');container.removeAttribute('aria-busy');return;
 }
 if(grp){
  const title=selectSub?groups[selectSub].t:grp.t;
  document.title=title+' — А-Спорт';$('#catalog-title').textContent=title;
  $('#catalog-intro').textContent=descriptions[selectSub||group]||'Модели, фотографии и артикулы фабрики.';
  out+='<div class="filter-line">'+link('catalog.html','Все направления')+link('index.html#kit','Собрать комплект')+'</div>';
  const childKeys=[...new Set([...(grp.children||[]),...Object.keys(groups).filter(k=>groups[k].p===group)])].filter(k=>groups[k] && k!==group);
  if(childKeys.length){
   out+='<nav class="sub-links" aria-label="Рубрики раздела"><a class="filter-chip '+(!selectSub?'active':'')+'" href="'+esc(catURL({group}))+'">Все позиции</a>'+childKeys.map(k=>'<a class="filter-chip" '+(k===selectSub?'aria-current="page"':'')+' href="'+esc(catURL({group,sub:k}))+'">'+esc(groups[k].t)+'</a>').join('')+'</nav>';
  }
 }else if(!query) {
  const ordered=[...new Set(['legkaya-atletika','komplektacziya-oborudovanie-legkoatleticheskix-stadionov','tribunyi','basketbol',...roots])].filter(i=>groups[i]);
  out+='<section class="catalog-section"><h2>По видам спорта и объектам</h2><div class="group-grid">'+ordered.map(k=>tile(groups[k],media,k,sectionEntries(groups,items,k).length)).join('')+'</div></section>';
 }
 if(query){const tokens=normalize(query).split(' ');filtered=filtered.filter(p=>{const full=normalize([p.t,p.sku,p.id,groups[p.g]?.t||'',...p.s.map(k=>groups[k]?.t||'')].join(' '));return tokens.every(t=>full.includes(t))});$('#catalog-intro').textContent='Результаты поиска по запросу «'+query+'».';
  out+='<div class="filter-line">'+link('catalog.html','Сбросить поиск')+'</div>';
 }
 const page=Math.max(1,Math.min(parseInt(params.get('page'),10)||1,Math.ceil(filtered.length/pageSize)));
 out+='<div class="results-head" id="results"><h2>'+(query?'Найденное оборудование':'Позиции каталога')+'</h2><span>'+filtered.length+'</span></div>';
 if(filtered.length)out+='<div class="product-grid">'+filtered.slice((page-1)*pageSize,page*pageSize).map(p=>product(p,media)).join('')+'</div>'+paginate(page,filtered.length);
 else if(query)out+='<p>Совпадений нет. Попробуйте другое название или артикул.</p>';
 else out+='<p>Комплектацию этого направления фабрика уточняет по запросу.</p>'+link('index.html#contacts','Связаться с отделом продаж','btn blue');
 if(grp)out+='<div class="filter-line">'+link('https://asport.su/'+encodeURIComponent(selectSub||group)+'.shtml','Раздел фабрики')+'</div>';
 if(!grp&&!query)out+='<div class="filter-line">'+link('materials.html','Фотоматериалы фабрики')+'</div>';
 container.innerHTML=out;container.removeAttribute('aria-busy');
 if(page>1&&!grp&&!query)$('#results').scrollIntoView({behavior:'instant'});
}
json('catalog.json').then(render).catch(()=>emptyError(container));
