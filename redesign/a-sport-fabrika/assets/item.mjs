import {$,esc,arrow,itemURL,catURL,link,json,photo,price,add,cart,kitGroup,orderUnit,emptyError} from './common.mjs';
const target=$('#item-view'),id=new URLSearchParams(location.search).get('id')||'';
async function run(){
 const {items,groups,media}=await json('catalog.json'),item=items.find(p=>p.id===id);
 if(!item){target.innerHTML='<h1>Модель не найдена</h1>'+link('catalog.html','Открыть каталог','btn blue');target.removeAttribute('aria-busy');return}
 const detail=(await json('items-'+item.d+'.json'))[id];document.title=item.t+' — А-Спорт';
 const group=groups[item.g]?.t||'Каталог', chapter=Object.keys(detail.prices);
 const breadcrumb='<nav class="crumb" aria-label="Навигационная цепочка"><a href="index.html">Главная</a><span aria-hidden="true">/</span><a id="back-catalog" href="'+esc(catURL({group:item.g}))+'">'+esc(group)+'</a><span aria-hidden="true">/</span><span>'+esc(item.sku)+'</span></nav>';
 const labels={list:'Цена прайса',dealer:'Для дилеров',bulk:'При покупке от 10 млн ₽'};
 const termNote = id==='3405'?'<p class="unit-note">Цена указана за одно посадочное место при заказе от 500 мест.</p>':'';
 const prices=chapter.length?'<table class="price-table"><tbody>'+Object.keys(labels).filter(key=>detail.prices[key]).map(key=>'<tr><td>'+labels[key]+'</td><td>'+price(detail.prices[key])+'</td></tr>').join('')+'</tbody></table>':'<p><strong>Цена по запросу</strong></p>';
 const gallery=detail.photos.length?'<div class="item-gallery"><button class="main-photo" id="open-photo" type="button" aria-label="Увеличить фотографию">'+photo(detail.photos[0],media,item.t,'full',false)+'</button><div class="thumbbar">'+(detail.photos.length>1?detail.photos.map((p,i)=>'<button type="button" data-pic="'+i+'" aria-label="Фотография '+(i+1)+' из '+detail.photos.length+'" aria-pressed="'+(i===0)+'">'+photo(p,media,'')+'</button>').join(''):'')+'</div></div>':'';
 const groupName=kitGroup(id)||group;
 target.innerHTML=breadcrumb+'<div class="item-layout '+(gallery?'':'no-photo')+'">'+gallery+'<div class="item-body"><span class="sku">'+esc(item.sku)+'</span><h1>'+esc(item.t)+'</h1>'+prices+termNote+'<p class="price-caveat">Цену, наличие и сроки подтверждает отдел продаж при расчёте заказа.</p><button id="add-item" class="btn blue" type="button">Добавить в комплект'+arrow+'</button>'+link('index.html?kit=1#contacts','К заявке','btn outline')+'<p id="item-message" role="status"></p>'+link('terms.html','Цены и доставка')+'</div></div><section class="specs"><h2>Описание и комплектация</h2>'+(detail.desc?detail.desc.split(/\n+/).filter(Boolean).map(text=>'<p>'+esc(text)+'</p>').join(''):'<p>'+esc(detail.full)+'</p>')+(/аналог Polanik/i.test(detail.full)?'<p>В типовом предложении фабрики указан аналог Polanik или эквивалент.</p>':'')+link('https://asport.su/'+encodeURIComponent(id)+'.shtml','Карточка фабрики')+'</section><dialog class="photo-dialog" aria-label="Увеличенная фотография"><div class="dialog-inner"><button type="button" id="close-photo">Закрыть</button><div id="enlarged"></div></div></dialog>';
 if(document.referrer){const u=new URL(document.referrer);if(u.origin===location.origin&&u.pathname===new URL('catalog.html',location.href).pathname)$('#back-catalog').href=u.href}
 target.removeAttribute('aria-busy');
 $('#add-item').addEventListener('click',()=>{add({...item,group:groupName});$('#item-message').textContent='В комплекте: '+cart().find(p=>p.id===id).qty+' '+orderUnit(item.id)});
 if(!gallery)return;
 let active=0;const dialog=$('.photo-dialog');$('.thumbbar').addEventListener('click',e=>{const b=e.target.closest('[data-pic]');if(!b)return;active=Number(b.dataset.pic);$('#open-photo').innerHTML=photo(detail.photos[active],media,item.t,'full',false);document.querySelectorAll('[data-pic]').forEach(x=>x.setAttribute('aria-pressed',String(x===b)))});
 $('#open-photo').addEventListener('click',()=>{$('#enlarged').innerHTML=photo(detail.photos[active],media,item.t,'full',false);dialog.showModal()});
 $('#close-photo').addEventListener('click',()=>dialog.close());dialog.addEventListener('click',e=>{if(e.target===dialog)dialog.close()});
}
run().catch(()=>emptyError(target));
