export const $ = (selector, scope = document) => scope.querySelector(selector);
export const esc = value => String(value ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
export const arrow = '<svg class="arr" aria-hidden="true" viewBox="0 0 24 24" fill="none"><path d="M4 12h15m-6-6 6 6-6 6" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"/></svg>';
export const sign = addition => '<svg viewBox="0 0 20 20" aria-hidden="true" fill="none"><path stroke="currentColor" stroke-width="1.8" stroke-linecap="round" d="M3 10h14' + (addition ? 'M10 3v14' : '') + '"/></svg>';
export function link(url, title, cls='link') {return '<a class="'+esc(cls)+'" href="'+esc(url)+'"><span>'+esc(title)+'</span>'+arrow+'</a>'}
export const itemURL = id => 'item.html?' + new URLSearchParams({id});
export const catURL = (params={}) => 'catalog.html' + (Object.keys(params).length ? '?' + new URLSearchParams(params) : '');
export const price = n => new Intl.NumberFormat('ru-RU').format(n) + ' ₽';
export async function json(file) {
  const response = await fetch('data/' + file);
  if (!response.ok) throw new Error('HTTP ' + response.status);
  return response.json();
}
export function photo(id, media, alt, kind='small', lazy=true) {
  if (!id || !media[id]) return '';
  const [width,height,small] = media[id];
  const path = 'media/' + ((kind === 'small' && small) ? 's-' : '') + id + '.webp';
  return '<img src="'+path+'" width="'+width+'" height="'+height+'" alt="'+esc(alt)+'" decoding="async"'+(lazy?' loading="lazy"':'')+'>';
}
export function emptyError(target) {
  target.innerHTML='<p>Не удалось загрузить раздел. Обновите страницу или откройте каталог фабрики.</p>'+link('https://asport.su/','Каталог фабрики');
  target.removeAttribute('aria-busy');
}
const cartKey='asport-equipment-v1';
function readCart() {
  try {
    const rows=JSON.parse(sessionStorage.getItem(cartKey) || '[]');
    return Array.isArray(rows)?rows.filter(x=>x && typeof x.id==='string' && typeof x.t==='string' && typeof x.sku==='string' && Number.isInteger(x.qty) && x.qty>0 && x.qty<=9999):[];
  } catch {return []}
}
let rows=readCart();
export function cart(){return rows.map(row=>({...row}))}
function save() {
  try {if(rows.length) sessionStorage.setItem(cartKey,JSON.stringify(rows)); else sessionStorage.removeItem(cartKey)} catch {}
  document.dispatchEvent(new CustomEvent('cartchange'));
}
export function add(row) {
  const existing=rows.find(x=>x.id===row.id);
  if(existing) existing.qty=Math.min(9999,existing.qty+1);
  else rows.push({id:row.id,t:row.t,sku:row.sku,group:row.group||'',qty:1});
  save();
}
export function quantity(id,n) {
  const row=rows.find(x=>x.id===id);
  if(!row || !Number.isInteger(n) || n<0 || n>9999) return;
  if(n===0) rows=rows.filter(x=>x.id!==id);
  else row.qty=n;
  save();
}
export function clearCart(){rows=[];save()}
export function orderUnit(id) {
  if(id==='plnk047')return 'пар.';
  if(id==='plnk002'||id==='plnk015')return 'компл.';
  if(id==='3405')return 'мест.';
  return 'шт.';
}
export function kitGroup(id) {
  const n=/^plnk(\d{3})$/.exec(id)?.[1];
  if(!n)return '';
  if(+n<9 || ['047','048'].includes(n)) return 'Дорожка';
  if((+n>=9 && +n<=21) || n==='054') return 'Сектор прыжков';
  return 'Инвентарь';
}
const menu=$('#navigation'), toggle=$('#nav-toggle');
function setMenu(open,focus=false) {
  menu.classList.toggle('open',open);
  toggle.setAttribute('aria-expanded',String(open));
  toggle.setAttribute('aria-label',open?'Закрыть меню':'Открыть меню');
  if(focus)toggle.focus();
}
toggle?.addEventListener('click',()=>setMenu(toggle.getAttribute('aria-expanded')!=='true'));
menu?.addEventListener('click',e=>{if(e.target.closest('a'))setMenu(false)});
document.addEventListener('keydown',e=>{if(e.key==='Escape' && menu.classList.contains('open'))setMenu(false,true)});
document.addEventListener('click',e=>{if(!e.target.closest('.head') && menu.classList.contains('open'))setMenu(false)});
matchMedia('(min-width:791px)').addEventListener('change',e=>{if(e.matches)setMenu(false)});
const allow=matchMedia('(hover:hover) and (pointer:fine) and (prefers-reduced-motion:no-preference)');
let active,frame=0;
function rest(){if(!active)return;for(const [k,v] of [['--dx','0px'],['--dy','0px'],['--tilt','0deg']])active.style.setProperty(k,v);active=null}
document.addEventListener('pointermove',e=>{
  if(!allow.matches)return;
  const block=e.target.closest('.react');
  if(block!==active){rest();active=block}
  if(!block)return;
  cancelAnimationFrame(frame);
  frame=requestAnimationFrame(()=>{if(active!==block)return;const r=block.getBoundingClientRect(),x=Math.max(-1,Math.min(1,(e.clientX-r.left)/Math.max(r.width,1)*2-1)),y=Math.max(-1,Math.min(1,(e.clientY-r.top)/Math.max(r.height,1)*2-1));block.style.setProperty('--dx',(x*5).toFixed(2)+'px');block.style.setProperty('--dy',(y*3).toFixed(2)+'px');block.style.setProperty('--tilt',(x*2.5).toFixed(2)+'deg')});
},{passive:true});
document.documentElement.addEventListener('pointerleave',rest);
const magnet=$('.head-contact');
magnet?.addEventListener('pointermove',e=>{if(!allow.matches)return;const r=magnet.getBoundingClientRect();$('.magnet',magnet).style.transform='translate('+((e.clientX-r.left)/r.width*5-2.5)+'px,'+((e.clientY-r.top)/r.height*5-2.5)+'px)'});
magnet?.addEventListener('pointerleave',()=>$('.magnet',magnet).style.transform='');
allow.addEventListener('change',()=>{rest();if(magnet)$('.magnet',magnet).style.transform=''});
