import {$,esc,link,photo,json,emptyError} from './common.mjs';
const target=$('#materials'),params=new URLSearchParams(location.search);
function galleryURL(id,p){const q=new URLSearchParams();if(id)q.set('id',id);if(p>1)q.set('page',p);return 'materials.html'+(q.size?'?'+q:'')}
function navigation(id,page,total){
 const m=Math.ceil(total/24);if(m<2)return '';
 return '<nav class="pagination" aria-label="Страницы фотоматериалов">'+(page>1?link(galleryURL(id,page-1),'Предыдущая','btn outline'):'')+'<span>Страница '+page+' из '+m+'</span>'+(page<m?link(galleryURL(id,page+1),'Следующая','btn outline'):'')+'</nav>';
}
Promise.all([json('catalog.json'),json('galleries.json')]).then(([{media},rows])=>{
 const id=params.get('id')||'',entry=rows.find(x=>x.id===id);
 const section=entry?entry.photos:rows,page=Math.max(1,Math.min(parseInt(params.get('page'),10)||1,Math.ceil(section.length/24)));
 const subset=section.slice((page-1)*24,page*24);
 if(entry){
 document.title=entry.t+' — А-Спорт';$('main h1').textContent=entry.t;$('.lede').textContent='Фотографии из материала фабрики.';
 target.innerHTML='<div class="material-head">'+link('materials.html','Все материалы')+link('https://asport.su/'+encodeURIComponent(id)+'.shtml','Исходная страница')+'</div><div class="material-photos">'+subset.map((p,i)=>'<figure>'+photo(p,media,entry.t+', фотография '+((page-1)*24+i+1),'full')+'</figure>').join('')+'</div>';
 }else{target.innerHTML='<div class="article-grid">'+subset.map(e=>'<a class="gallery-card react" href="'+esc(galleryURL(e.id,1))+'"><div class="prodpic">'+photo(e.photos[0],media,e.t)+'</div><strong>'+esc(e.t)+'</strong><span class="sku">Фотографий: '+e.photos.length+'</span></a>').join('')+'</div>'}
 target.insertAdjacentHTML('beforeend',navigation(entry?id:'',page,section.length));
}).catch(()=>emptyError(target));
