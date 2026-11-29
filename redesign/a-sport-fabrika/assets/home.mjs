import {$,esc,link,arrow,sign,itemURL,json,add,cart,clearCart,quantity,orderUnit,emptyError} from './common.mjs';
import {mountScene} from './scene.mjs';
const cleanup=mountScene($('#hero-model'));
window.addEventListener('pagehide',e=>{if(!e.persisted)cleanup()},{once:true});
function motion() {
  if(!window.gsap||!window.ScrollTrigger)return;
  gsap.registerPlugin(ScrollTrigger);
  gsap.matchMedia().add('(prefers-reduced-motion: no-preference)',()=>{
    gsap.timeline({defaults:{ease:'none'},scrollTrigger:{trigger:'.anatomy',start:'top 99%',end:'bottom 58%',scrub:true,invalidateOnRefresh:true}})
     .fromTo('.mat-layer',{x:51,y:48,opacity:.5},{x:0,y:0,opacity:1,duration:.48},0)
     .fromTo('.posts-layer',{x:-67,y:-34,opacity:.55},{x:0,y:0,opacity:1,duration:.52},.12)
     .fromTo('.bar-layer',{x:58,y:-85,opacity:.52},{x:0,y:0,opacity:1,duration:.53},.44);
  });
  document.fonts.ready.then(()=>ScrollTrigger.refresh());
}
motion();
let model,group=0,attached=false;
const list=$('#kit-options'), tabs=$('#kit-tabs'), live=$('#kit-live'), basket=$('#cart-list'),form=$('#request-form'), success=$('#form-success');
function announce(message){live.textContent=message}
function renderGroup() {
  const [name,choices]=model.groups[group];
  tabs.querySelectorAll('button').forEach((button,index)=>button.setAttribute('aria-pressed',String(index===group)));
  list.setAttribute('aria-label',name);
  list.innerHTML=choices.map(([id,detail])=>{
    const p=model.items[id];if(!p)return '';
    const [title,sku,img]=p;
    return '<article class="kit-option react"><div class="prodpic">'+(img?'<img src="media/'+esc(img)+'.webp" width="76" height="64" loading="lazy" alt="">':'')+'</div><div><span class="sku">'+esc(sku)+'</span><h3><a href="'+itemURL(id)+'">'+esc(title)+'</a></h3><p class="kit-details">'+esc(detail)+'</p></div><button class="add-btn" type="button" data-id="'+esc(id)+'" aria-label="Добавить в комплект: '+esc(title)+'">'+sign(true)+'<span class="add-label">Добавить</span></button></article>';
  }).join('');
}
function displayCart(){
 const rows=cart();$('#cart-count').textContent=rows.length;
 basket.innerHTML=rows.length?'<ul class="cart-list">'+rows.map(r=>'<li class="cart-row" data-row="'+esc(r.id)+'"><span class="sku">'+esc([r.group,r.sku].filter(Boolean).join(' · '))+'</span><span class="cart-name">'+esc(r.t)+'</span><div class="cart-controls"><button type="button" class="small-step" data-action="minus" aria-label="Уменьшить количество: '+esc(r.t)+'">'+sign(false)+'</button><input class="qty" type="number" step="1" min="1" max="9999" value="'+r.qty+'" inputmode="numeric" aria-label="Количество: '+esc(r.t)+'"><button type="button" class="small-step" data-action="plus" '+(r.qty===9999?'disabled':'')+' aria-label="Увеличить количество: '+esc(r.t)+'">'+sign(true)+'</button><button type="button" class="remove-row" data-action="remove" aria-label="Удалить из комплекта: '+esc(r.t)+'">Убрать</button></div></li>').join('')+'</ul>':'<p class="empty-cart">Комплект пока пуст. Добавьте первую позицию из списка.</p>';
 $('#transfer').disabled=!rows.length;$('#cart-clear').hidden=!rows.length;
 if(attached)renderRequest();
}
function requestItems(rows){return '<ul class="request-list">'+rows.map(r=>'<li>'+esc(r.t)+' · '+esc(r.sku)+' · <b>'+r.qty+' '+orderUnit(r.id)+'</b></li>').join('')+'</ul>'}
function renderRequest(){
 const rows=cart();
 $('#request-selection').innerHTML=attached&&rows.length?'<div class="request-box"><strong>Позиции из комплекта</strong>'+requestItems(rows)+link('#kit','Изменить комплект')+'</div>':'';
}
tabs.addEventListener('click',e=>{const b=e.target.closest('button[data-tab]');if(b){group=Number(b.dataset.tab);renderGroup()}});
list.addEventListener('click',e=>{const b=e.target.closest('button[data-id]');if(!b)return;const id=b.dataset.id,[t,sku]=model.items[id];add({id,t,sku,group:model.groups[group][0]});announce('Добавлено: '+t+'. Количество '+cart().find(x=>x.id===id).qty)});
basket.addEventListener('click',e=>{
 const b=e.target.closest('button[data-action]');if(!b)return;
 const id=b.closest('[data-row]').dataset.row,r=cart().find(x=>x.id===id),action=b.dataset.action;
 const n=action==='remove'?0:r.qty+(action==='plus'?1:-1);
 quantity(id,n);announce(n?r.t+', количество '+n:'Позиция удалена');
 const target=Array.from(basket.querySelectorAll('[data-row]')).find(el=>el.dataset.row===id);
 (target?.querySelector('button[data-action="'+action+'"]')??basket.querySelector('button')??tabs.querySelector('[aria-pressed=true]'))?.focus({preventScroll:true});
});
basket.addEventListener('change',e=>{
 if(!e.target.matches('.qty'))return;
 const id=e.target.closest('[data-row]').dataset.row, last=cart().find(x=>x.id===id)?.qty;
 const n=Number(e.target.value);
 if(!Number.isInteger(n)||n<1||n>9999){e.target.value=last;announce('Количество — от 1 до 9999.');return}
 quantity(id,n);announce('Количество сохранено: '+n);
});
$('#cart-clear').addEventListener('click',()=>{attached=false;clearCart();renderRequest();announce('Комплект очищен');tabs.querySelector('[aria-pressed=true]')?.focus({preventScroll:true})});
document.addEventListener('cartchange',displayCart);
$('#transfer').addEventListener('click',()=>{
 attached=true;success.hidden=true;form.hidden=false;renderRequest();location.hash='contacts';$('#contacts').scrollIntoView();form.elements.who.focus({preventScroll:true});
});
form.addEventListener('input',e=>{e.target.removeAttribute('aria-invalid');$('#form-error').textContent=''});
form.addEventListener('submit',e=>{
 e.preventDefault();const who=form.elements.who,reply=form.elements.reply,message=form.elements.message,rows=attached?cart():[];
 const invalid=!who.value.trim()?[who,'Укажите, как к вам обращаться.']:(!reply.value.trim()||!reply.checkValidity())?[reply,'Введите действующий адрес электронной почты.']:!rows.length&&!message.value.trim()?[message,'Опишите оборудование или перенесите комплект из подбора.']:null;
 if(invalid){invalid[0].setAttribute('aria-invalid','true');$('#form-error').textContent=invalid[1];invalid[0].focus();return}
 $('#success-items').innerHTML=rows.length?requestItems(rows):'';form.reset();form.hidden=true;success.hidden=false;success.focus();$('#form-error').textContent='';
});
$('#again').addEventListener('click',()=>{attached=false;clearCart();renderRequest();success.hidden=true;$('#success-items').textContent='';form.hidden=false;form.reset();form.elements.who.focus()});
if(new URLSearchParams(location.search).get('kit')==='1' && cart().length)attached=true;
displayCart();renderRequest();
json('kit.json').then(data=>{model=data;tabs.innerHTML=data.groups.map(([t],i)=>'<button type="button" data-tab="'+i+'" aria-pressed="'+(i===0)+'">'+esc(t)+'</button>').join('');renderGroup()}).catch(()=>emptyError(list));
