const one = (selector, root = document) => root.querySelector(selector);
const all = (selector, root = document) => Array.from(root.querySelectorAll(selector));
const preference = matchMedia('(prefers-reduced-motion: reduce)');
const pointerFine = matchMedia('(hover: hover) and (pointer: fine)');
const plain = (tag, content) => Object.assign(document.createElement(tag), {textContent: content});
const jump = element => {
  element.scrollIntoView({behavior: preference.matches ? 'instant' : 'smooth', block: 'start'});
};

function navigation() {
  const button = one('.nav-toggle');
  const nav = one('#mobile-nav');
  function close(restore = false) {
    button.setAttribute('aria-expanded','false');
    button.setAttribute('aria-label','Открыть меню');
    nav.hidden = true;
    if (restore) button.focus({preventScroll:true});
  }
  button.addEventListener('click', () => {
    if (!nav.hidden) return close();
    nav.hidden = false;
    button.setAttribute('aria-expanded','true');
    button.setAttribute('aria-label','Закрыть меню');
  });
  nav.addEventListener('click', () => close());
  document.addEventListener('pointerdown', ev => {if (!nav.hidden && !ev.target.closest('.topbar')) close();});
  document.addEventListener('keydown', ev => {if (ev.key === 'Escape' && !nav.hidden) close(true);});
  document.addEventListener('focusin', ev => {if (!nav.hidden && !ev.target.closest('.topbar')) close();});
  matchMedia('(max-width: 880px)').addEventListener('change', () => close());
}
function pointerArt() {
  const magnetic = one('.magnet');
  const react = [...all('.react-surface'),magnetic,...all('.service-flow article'),...all('.contact-copy')];
  let frame = 0, last = null;
  function reset(el) {
    for (const key of ['--mx','--my','--shift-x','--shift-y','--shine-x','--shine-y']) el.style.removeProperty(key);
  }
  function update() {
    frame = 0;
    if (!last || preference.matches || !pointerFine.matches) return;
    const {el, x, y} = last;
    const r = el.getBoundingClientRect();
    const u = Math.min(1,Math.max(0,(x-r.left)/r.width)), v = Math.min(1,Math.max(0,(y-r.top)/r.height));
    el.style.setProperty('--shine-x',(u*100)+'%');
    el.style.setProperty('--shine-y',(v*100)+'%');
    el.style.setProperty('--shift-x',((u-.5)*12)+'px');
    el.style.setProperty('--shift-y',((v-.5)*8)+'px');
    if (el===magnetic) {
      el.style.setProperty('--mx',((u-.5)*7)+'px');
      el.style.setProperty('--my',((v-.5)*5)+'px');
    }
  }
  for (const el of react) {
    el.addEventListener('pointermove', e=>{
      if (!pointerFine.matches || preference.matches) return;
      last={el,x:e.clientX,y:e.clientY}; if(!frame) frame=requestAnimationFrame(update);
    });
    el.addEventListener('pointerleave',()=>{if(last?.el===el)last=null;reset(el);});
  }
  preference.addEventListener('change',()=>{last=null;react.forEach(reset);});
}
function galleryViewer() {
  const dlg = one('#lightbox'), pics=all('[data-photo]');
  if (!pics.length || typeof dlg.showModal !== 'function') return;
  const groups=[];
  for (const a of pics) if (!groups.some(x=>x.href===a.href)) groups.push(a);
  const photo=one('#light-img'),caption=one('#light-caption'),count=one('#slide-count');
  const prev=one('#light-prev'),next=one('#light-next');let at=0,opener=null;
  function show(offset) {
    at=(offset+groups.length)%groups.length;
    const a=groups[at];
    photo.src=a.href;photo.alt=a.dataset.caption||'';
    caption.textContent=a.dataset.caption||'';count.textContent=(at+1)+' / '+groups.length;
    prev.hidden=next.hidden=groups.length<2;
  }
  pics.forEach(a=>a.addEventListener('click',ev=>{
    if(ev.metaKey||ev.ctrlKey||ev.shiftKey||ev.altKey)return;
    ev.preventDefault();opener=a;show(groups.findIndex(x=>x.href===a.href));dlg.showModal();one('#close-light').focus();
  }));
  one('#close-light').addEventListener('click',()=>dlg.close());
  prev.addEventListener('click',()=>show(at-1)); next.addEventListener('click',()=>show(at+1));
  dlg.addEventListener('keydown',ev=>{
    if(ev.key==='ArrowLeft'){ev.preventDefault();show(at-1);}
    if(ev.key==='ArrowRight'){ev.preventDefault();show(at+1);}
  });
  dlg.addEventListener('click',ev=>{if(ev.target===dlg)dlg.close();});
  dlg.addEventListener('close',()=>{photo.removeAttribute('src');opener?.focus({preventScroll:true});});
}
function catalogSearch(){
  const field=one('#model-search');if(!field)return;
  const count=one('#search-count'),results=one('#results'),overview=one('#catalog-overview');
  const norm=s=>s.toLocaleLowerCase('ru').replaceAll('ё','е').replace(/[–—‐‑-]/g,' ').replace(/\s+/g,' ').trim();
  const entries=all('li[data-term]',results).map(el=>[el,norm(el.dataset.term)]);
  function filter(){
    const q=norm(field.value),words=q.split(' ');let found=0;
    results.hidden=!q;overview.hidden=!!q;
    entries.forEach(([e,t])=>{e.hidden=!words.every(x=>t.includes(x));if(!e.hidden)found++;});
    count.textContent=q?(found?'Найдено: '+found:'Совпадений нет'):'';
  }
  field.addEventListener('input',filter);filter();
}
function productionCycle(){
  const scene=one('#process');if(!scene)return;
  const phases=all('.cycle li',scene);let frame=0, visible=false;
  function paint(){
    frame=0;const rect=scene.getBoundingClientRect();
    const progress=preference.matches?.47:Math.min(1,Math.max(0,(innerHeight-rect.top)/(innerHeight*.72+rect.height*.6)));
    const x=54+progress*348;
    scene.style.setProperty('--rack-x',x+'px');
    const stage=progress<.31?0:progress<.75?1:2;
    scene.style.setProperty('--bun',['#ead0a2','#e2bb88','#d69c57'][stage]);
    phases.forEach((p,i)=>p.classList.toggle('is-active',i===stage));
  }
  function tick(){if(visible&&!frame)frame=requestAnimationFrame(paint);}
  const io=new IntersectionObserver(es=>{visible=es[0].isIntersecting;if(visible)tick();},{rootMargin:'100px'});
  io.observe(scene);addEventListener('scroll',tick,{passive:true});addEventListener('resize',tick);
  preference.addEventListener('change',paint);paint();
}
async function ovenScene(){
  const container=one('#oven-stage');if(!container)return;
  const button=one('#stage-step');const label=one('span',button);
  const scene=await import(new URL(container.dataset.module, document.baseURI).href);
  const dispose=scene.mountScene(one('.scene-mount',container));
  button.addEventListener('click',()=>{
    const next=button.getAttribute('aria-pressed')!=='true';
    button.setAttribute('aria-pressed',String(next));label.textContent=next?'Общий вид':'Загрузить стеллаж';
    container.dispatchEvent(new CustomEvent('oven-stage',{detail:next?1:0}));
  });
  let previousY=scrollY;
  addEventListener('scroll',()=>{
    if(Math.abs(scrollY-previousY)>2 && button.getAttribute('aria-pressed')==='true'){
      button.setAttribute('aria-pressed','false');label.textContent='Загрузить стеллаж';
    }
    previousY=scrollY;
  },{passive:true});
  addEventListener('pagehide',ev=>{if(!ev.persisted)dispose();},{once:true});
}
function projectRequest(){
  const form=one('#request-form');if(!form)return;
  const kits=JSON.parse(one('#kit-data').textContent),names=JSON.parse(one('#model-names').textContent);
  const params=new URLSearchParams(location.search), radios=all('input[name=oven]');
  const cabinetWrap=one('#cabinets'), extras=all('input[name=extra]');
  const attachment=one('#attachment'), success=one('#success'), person=one('#person'), reach=one('#reach');
  let oven=Object.hasOwn(kits,params.get('oven'))?params.get('oven'):'33m';
  let cabinet=0, origin=null, selectedModel='';
  const paramModel=params.get('model');
  if(Object.hasOwn(names,paramModel)){origin='model';selectedModel=names[paramModel];}
  radios.find(r=>r.value===oven).checked=true;
  const choice=()=>kits[oven], box=()=>choice().cabinets[cabinet];
  const extraLabels=()=>extras.filter(e=>e.checked).map(e=>e.value);
  function attachmentName(){return origin==='model'?selectedModel:origin==='kit'?choice().model+' + '+box().name:'';}
  function renderAttachment(){
    attachment.hidden=!origin;
    one('#attach-title').textContent=attachmentName();
    one('#attach-services').textContent=origin==='kit'&&extraLabels().length?'Дополнительно — '+extraLabels().join(', '):'';
  }
  function renderNumbers(){
    const model=choice(),cab=box(),head=plain('h3','');
    head.append(document.createTextNode(model.model),document.createElement('br'),document.createTextNode('+ '+cab.name));
    one('#combo-output').replaceChildren(head);
    one('#choice-context').textContent=model.note;
    one('#choice-note').textContent=cab.note;
    one('#choice-card').href=model.source;one('#choice-evidence').href=cab.ref;
    renderAttachment();
  }
  function renderCabinets(){
    const labels=choice().cabinets.map((cab,i)=>{
      const label=document.createElement('label');label.className='cab-choice';
      const radio=document.createElement('input');radio.type='radio';radio.name='cabinet';radio.value=String(i);radio.checked=i===cabinet;
      const body=document.createElement('span');body.append(document.createElement('i'),plain('strong',cab.name),plain('small',cab.method));label.append(radio,body);return label;
    });
    cabinetWrap.replaceChildren(...labels);renderNumbers();
  }
  function resetChoice(){
    oven='33m';cabinet=0;radios.find(r=>r.value===oven).checked=true;
    extras.forEach(e=>e.checked=false);
    if(origin==='kit')origin=null;
    renderCabinets();
  }
  radios.forEach(r=>r.addEventListener('change',()=>{oven=r.value;cabinet=0;renderCabinets();}));
  cabinetWrap.addEventListener('change',ev=>{cabinet=Number(ev.target.value);renderNumbers();});
  extras.forEach(e=>e.addEventListener('change',renderAttachment));
  one('#reset-config').addEventListener('click',resetChoice);
  one('#remove-attachment').addEventListener('click',()=>{origin=null;renderAttachment();person.focus({preventScroll:true});});
  one('#attach').addEventListener('click',()=>{
    origin='kit';form.hidden=false;success.hidden=true;renderAttachment();
    jump(one('#contacts'));person.focus({preventScroll:true});
  });
  function error(field,message){
    field.setAttribute('aria-invalid',String(!!message));one('#'+field.id+'-error').textContent=message;
  }
  function validContact(raw){
    const trimmed=raw.trim(),digits=trimmed.replace(/\D/g,'');
    return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmed)||(/^\+?[\d\s().-]+$/.test(trimmed)&&digits.length>=7&&digits.length<=15);
  }
  for(const field of [person,reach])field.addEventListener('input',()=>{if(field.getAttribute('aria-invalid')==='true')error(field,'');});
  form.addEventListener('submit',e=>{
    e.preventDefault();const name=person.value.trim();
    const invalidName=!name,invalidReach=!validContact(reach.value);
    error(person,invalidName?'Укажите ваше имя.':'');
    error(reach,invalidReach?'Укажите номер телефона или адрес электронной почты.':'');
    if(invalidName||invalidReach){(invalidName?person:reach).focus();return;}
    const text=one('#success-text');text.replaceChildren();
    text.append(plain('strong',name),document.createTextNode(', ваш контакт — '+reach.value.trim()+'.'));
    if(origin)text.append(document.createElement('br'),document.createTextNode('Оборудование — '+attachmentName()+'.'));
    if(origin==='kit'&&extraLabels().length)text.append(document.createElement('br'),document.createTextNode('Работы — '+extraLabels().join(', ')+'.'));
    if(one('#wish').value.trim())text.append(document.createElement('br'),document.createTextNode('Задача — '+one('#wish').value.trim()));
    form.hidden=true;success.hidden=false;success.focus();
  });
  one('#again').addEventListener('click',()=>{
    form.reset();origin=null;selectedModel='';error(person,'');error(reach,'');resetChoice();
    one('#success-text').replaceChildren();success.hidden=true;form.hidden=false;renderAttachment();person.focus();
  });
  renderCabinets();one('#send-demo').disabled=false;
}
navigation();galleryViewer();catalogSearch();projectRequest();pointerArt();productionCycle();ovenScene();
