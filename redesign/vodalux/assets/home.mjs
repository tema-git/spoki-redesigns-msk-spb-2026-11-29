import {mountScene} from './parus.mjs?v=1';
const root=document.body.dataset.root||'./';
const motion=matchMedia('(prefers-reduced-motion: reduce)');
const model=document.getElementById('fountain-model');
try{mountScene(model,{fps:26,maxDpr:1.6});}catch{model.classList.add('fallback');const img=new Image();img.alt='Фонтан «Парус» на Ивановских прудах';img.src=new URL('parus-fallback.webp',import.meta.url);model.append(img);}
const process=document.querySelector('.process'),board=document.querySelector('.scene-board');let queued=false,active=false;
const clamp=(n,min=0,max=1)=>Math.max(min,Math.min(max,n));
function scrollScene(){
 queued=false;if(!active||motion.matches)return;
 const rect=process.getBoundingClientRect(),pos=clamp((innerHeight-rect.top)/(innerHeight+rect.height*.38)),stream=clamp((pos-.12)/.56),light=clamp((pos-.42)/.43);
 board.style.setProperty('--housing',((1-clamp(pos/.6))*42).toFixed(2)+'px');
 board.style.setProperty('--flange',(-34*(1-clamp(pos/.57))).toFixed(2)+'px');
 board.style.setProperty('--stream',(.18+.82*stream).toFixed(3));board.style.setProperty('--water-opacity',(.25+.75*stream).toFixed(3));board.style.setProperty('--light',(.12+.88*light).toFixed(3));
}
function queueScene(){if(!queued&&active){queued=true;requestAnimationFrame(scrollScene);}}
new IntersectionObserver(entries=>{active=entries[0].isIntersecting;if(active)queueScene();},{rootMargin:'10% 0px'}).observe(process);
addEventListener('scroll',queueScene,{passive:true});addEventListener('resize',queueScene);motion.addEventListener('change',queueScene);
const form=document.querySelector('#brief-form'), chosen=form.elements.example, error=document.querySelector('#form-error'),ready=document.querySelector('#brief-ready');
const escape=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const arrow='<svg class="icon arrow" width="18" height="18" aria-hidden="true" viewBox="0 0 24 24" stroke="currentColor" stroke-width="1.8" fill="none"><path d="M4 12h15m-6-6 6 6-6 6"/></svg>';
const compareIcon='<svg aria-hidden="true" class="icon" width="18" height="18" viewBox="0 0 24 24" stroke="currentColor" stroke-width="1.6" fill="none"><path d="M3.5 5.5h6v13h-6zM14.5 5.5h6v13h-6z"/></svg>';
const matches=document.querySelector('#matches'), compareBox=document.querySelector('#compare-box'), count=document.querySelector('#find-count'), more=document.querySelector('#more-matches'), announcer=document.querySelector('#find-status');
const places=[...document.querySelectorAll('input[name=place]')],jets=[...document.querySelectorAll('input[name=jet]')];
const examples=await fetch(new URL('examples.json',import.meta.url)).then(r=>r.json());
const byId=new Map(examples.map(x=>[x.id,x]));const compared=new Set();let limit=3;
function editForm(){form.hidden=false;ready.hidden=true;error.hidden=true;}
function choose(id){
 const item=byId.get(id);if(!item)return;
 editForm();chosen.value=item.title+' — '+item.city+' · '+item.jets.join(', ');chosen.dispatchEvent(new Event('input',{bubbles:true}));
 history.replaceState(null,'','#contacts');document.getElementById('contacts').scrollIntoView({block:'start'});chosen.focus({preventScroll:true});
}
function card(x){
 const comparedNow=compared.has(x.id),photo=x.img?'<img src="'+escape(x.img)+'" alt="'+escape(x.title)+'" width="'+x.w+'" height="'+x.h+'" loading="lazy" decoding="async">':'';
 return '<article class="match-card" data-react><a class="photo-link" href="'+escape(x.p)+'" aria-label="'+escape(x.title)+'">'+photo+'</a><div class="match-body"><div class="work-meta">'+escape(x.city)+'</div><h3><a href="'+escape(x.p)+'">'+escape(x.title)+'</a></h3><p>'+escape(x.jets.join(' · '))+'</p><div class="match-actions"><button class="action red" data-choose="'+x.id+'">В бриф'+arrow+'</button><button class="compare-button" data-compare="'+x.id+'" aria-pressed="'+comparedNow+'">'+compareIcon+(comparedNow?'В сравнении':'Сравнить')+'</button></div></div></article>';
}
function showComparison(){
 compareBox.hidden=compared.size===0;if(!compared.size){compareBox.replaceChildren();return;}
 const contents=[...compared].map(id=>{const x=byId.get(id);return '<div class="compare-card"><h4>'+escape(x.title)+'</h4><p>'+escape(x.city)+'</p><dl>'+[['Площадка',x.place],['Струи',x.jets.join(', ')],['Конструкция',x.kind]].map(([k,v])=>'<div><dt>'+k+'</dt><dd>'+escape(v)+'</dd></div>').join('')+'</dl><p>'+escape(x.desc)+'</p><div class="compare-actions"><button class="action red" data-choose="'+id+'">В бриф'+arrow+'</button><button class="quiet-button" data-remove="'+id+'">Убрать</button></div></div>';}).join('');
 compareBox.innerHTML='<div class="section-head"><h3>Сравнение объектов</h3><button data-clear-compare class="quiet-button">Очистить</button></div><div class="compare-grid">'+contents+(compared.size===1?'<p>Добавьте ещё один объект, чтобы сравнить рисунок воды и конструкцию.</p>':'')+'</div>';
}
function render(){
 const place=places.find(r=>r.checked)?.value||'',jet=jets.find(r=>r.checked)?.value||'';
 const found=examples.filter(x=>(!place||x.place===place)&&(!jet||x.jets.includes(jet)));
 count.textContent='Подходящих объектов — '+found.length;
 matches.innerHTML=found.length?found.slice(0,limit).map(card).join(''):'<p class="empty">В подборке пока нет такого сочетания. Измените рисунок воды или место установки.</p>';
 more.hidden=found.length<=limit;showComparison();
}
for(const el of [...places,...jets])el.addEventListener('change',()=>{limit=3;render();});
function resetFilter(){places[0].checked=jets[0].checked=true;compared.clear();limit=3;render();announcer.textContent='Подбор сброшен.';}
document.querySelector('#find-reset').addEventListener('click',resetFilter);more.addEventListener('click',()=>{const shown=limit;limit+=3;render();matches.querySelectorAll('.work-meta')[shown]?.closest('article').querySelector('a')?.focus({preventScroll:true});});
document.getElementById('finder').addEventListener('click',e=>{
 const b=e.target.closest('button');if(!b)return;
 if(b.dataset.choose){choose(b.dataset.choose);return;}
 if(b.hasAttribute('data-clear-compare')){compared.clear();render();document.querySelector('#find-reset').focus({preventScroll:true});return;}
 const id=b.dataset.compare||b.dataset.remove;if(!id)return;
 if(compared.has(id))compared.delete(id);else if(compared.size<2)compared.add(id);else{announcer.textContent='В сравнении уже два объекта. Уберите один, чтобы добавить другой.';const msg=document.createElement('p');msg.className='compare-limit';msg.setAttribute('role','status');msg.textContent=announcer.textContent;compareBox.querySelector('.compare-limit')?.remove();compareBox.prepend(msg);compareBox.scrollIntoView({block:'center'});compareBox.querySelector('button')?.focus({preventScroll:true});return;}
 render();announcer.textContent='Объектов в сравнении — '+compared.size;
 if(b.dataset.compare){matches.querySelector('[data-compare="'+id+'"]')?.focus({preventScroll:true});}
 else{(compareBox.querySelector('button')||document.querySelector('#find-reset')).focus({preventScroll:true});}
});
function briefText(){const f=form.elements;return ['Бриф на фонтан','Имя — '+f.client.value.trim(),'Для связи — '+f.contact.value.trim(),f.example.value.trim()&&'Пример — '+f.example.value.trim(),f.notes.value.trim()&&'О площадке — '+f.notes.value.trim()].filter(Boolean).join('\n');}
form.addEventListener('submit',e=>{
 e.preventDefault();error.hidden=true;const name=form.elements.client,contact=form.elements.contact;
 [name,contact].forEach(f=>f.removeAttribute('aria-invalid'));
 const value=contact.value.trim(),phone=value.replace(/\D/g,'');
 const badPhone=!/^[+\d\s().-]+$/.test(value)||phone.length<7||phone.length>15;
 const validMail=/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);
 const bad=name.value.trim().length<2?name:(!validMail&&badPhone)?contact:null;
 if(bad){bad.setAttribute('aria-invalid','true');bad.setAttribute('aria-describedby','form-error');error.textContent=bad===name?'Укажите имя из двух или более букв.':'Укажите телефон с кодом города или электронную почту.';error.hidden=false;bad.focus();return;}
 ready.querySelector('.brief-result').textContent=briefText();form.hidden=true;ready.hidden=false;ready.focus();
});
form.addEventListener('input',e=>{e.target.removeAttribute('aria-invalid');e.target.removeAttribute('aria-describedby');error.hidden=true;});
document.querySelector('#edit-brief').addEventListener('click',()=>{editForm();form.elements.client.focus();});
document.querySelector('#new-brief').addEventListener('click',()=>{form.reset();form.elements.example.value='';ready.querySelector('.brief-result').textContent='';editForm();form.elements.client.focus();});
document.querySelector('#save-brief').addEventListener('click',()=>{
 const blob=new Blob(['\uFEFF'+briefText()],{type:'text/plain;charset=utf-8'}),url=URL.createObjectURL(blob),a=document.createElement('a');
 a.href=url;a.download='VODALUX-brief.txt';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
});
render();
const incoming=new URLSearchParams(location.search).get('item');
if(incoming){const item=await fetch(new URL('item-titles.json',import.meta.url)).then(r=>r.json());if(Object.hasOwn(item,incoming))chosen.value=item[incoming];}

