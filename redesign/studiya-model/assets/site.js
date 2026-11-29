'use strict';
const one = (s, root=document) => root.querySelector(s);
const many = (s, root=document) => Array.from(root.querySelectorAll(s));
const base = new URL(document.body.dataset.root, location.href);
const reduced = matchMedia('(prefers-reduced-motion: reduce)');

function navigation() {
  const button = one('.menub'), nav = one('#main-nav');
  function close() { button.setAttribute('aria-expanded','false');button.setAttribute('aria-label','Открыть меню');nav.classList.remove('open'); }
  button.addEventListener('click', () => {
    if (button.getAttribute('aria-expanded') === 'true') { close(); return; }
    nav.classList.add('open');button.setAttribute('aria-expanded','true');button.setAttribute('aria-label','Закрыть меню');
  });
  document.addEventListener('keydown', event => {
    if(event.key === 'Escape' && nav.classList.contains('open')){close();button.focus();}
  });
  document.addEventListener('pointerdown',event => {if(!event.target.closest('.mast'))close();});
  many('a',one('.mast')).forEach(a => a.addEventListener('click',close));
  matchMedia('(max-width: 900px)').addEventListener('change',close);
}

function interactions() {
  const pointer = matchMedia('(pointer: fine)');
  const visual = '.work-link,.service-row,.journal article,.recommend,.contact-grid';
  let previous=null,frame=0,current=null,lastX=0,lastY=0;
  function paint(){
    frame=0;if(reduced.matches||!pointer.matches||!current)return;
    const r=current.getBoundingClientRect();
    if(!r.width||!r.height)return;
    const x=Math.max(0,Math.min(1,(lastX-r.left)/r.width)), y=Math.max(0,Math.min(1,(lastY-r.top)/r.height));
    current.style.setProperty('--px',(100*x)+'%');current.style.setProperty('--py',(100*y)+'%');
    current.style.setProperty('--tiltX',((x-.5)*4.4)+'px');current.style.setProperty('--tiltY',((y-.5)*4.4)+'px');
    if(current.matches('.contact-button')){current.style.setProperty('--mx',((x-.5)*6)+'px');current.style.setProperty('--my',((y-.5)*5)+'px');}
    if(current.matches('#hero-model')&&!current.classList.contains('has-3d')){current.style.setProperty('--fallback-turn',((x-.5)*8)+'deg');current.style.setProperty('--fallback-pan',((y-.5)*8)+'px');}
  }
  function clear(el){if(!el)return;for(const prop of ['--mx','--my','--tiltX','--tiltY','--fallback-turn','--fallback-pan'])el.style.removeProperty(prop);}
  document.addEventListener('pointermove', event => {
    if(event.pointerType==='touch'||reduced.matches||!pointer.matches)return;
    current=event.target.closest(visual+',.contact-button,#hero-model');
    if(current!==previous){clear(previous);previous=current;}
    if(!current)return;
    lastX=event.clientX;lastY=event.clientY;if(!frame)frame=requestAnimationFrame(paint);
  },{passive:true});
  document.addEventListener('pointerleave',()=>{clear(previous);current=null;});
}

function assemblyScroll(){
  const area=one('[data-process]');if(!area)return;
  const stage=one('#hero-model');
  const fallbackScroll=()=>{
    if(stage && !stage.classList.contains('has-3d'))stage.style.setProperty('--spread',reduced.matches?0:Math.min(1,scrollY/400));
  };
  window.addEventListener('scroll',fallbackScroll,{passive:true});reduced.addEventListener('change',fallbackScroll);fallbackScroll();
  const art=one('.cut-paper .assembly-art',area), phases=many('.parts li',area);
  const state=(progress)=>phases.forEach((li,i)=>li.classList.toggle('active',i===Math.min(2,Math.floor(progress*3))));
  const gsap=window.gsap,trigger=window.ScrollTrigger;
  if(gsap&&trigger){
    gsap.registerPlugin(trigger);
    const media=gsap.matchMedia();
    media.add('(prefers-reduced-motion: no-preference)',()=>{
      const timeline=gsap.timeline({defaults:{ease:'none'},scrollTrigger:{trigger:area,start:'top 96%',end:'bottom 71%',scrub:true,onUpdate:t=>state(t.progress)}});
      timeline.fromTo(one('.part-base',art),{x:-18,y:30},{x:0,y:0,duration:.42},0)
        .fromTo(one('.part-bowl',art),{x:9,y:-10},{x:0,y:0,duration:.51},.12)
        .fromTo(one('.part-roof',art),{x:37,y:-62},{x:0,y:0,duration:.76},.23);
    });
    media.add('(prefers-reduced-motion: reduce)',()=>{state(1);});
  } else {state(1);}
}

function gallery(){
  const grid=one('#work-grid');if(!grid)return;
  const input=one('#work-search'),cards=many('.work-card',grid),tabs=many('[data-type]'),more=one('#more-works');
  const normal=s=>s.toLocaleLowerCase('ru').replaceAll('ё','е').trim();
  let filter='0',limit=12;
  function apply(updateAddress=false){
    const q=normal(input.value);
    const matched=cards.filter(card=>(filter==='0'||card.dataset.cats.split(' ').includes(filter)) && normal(card.dataset.search).includes(q));
    const visible=new Set(matched.slice(0,limit));
    cards.forEach(card=>{card.hidden=!visible.has(card);});
    tabs.forEach(tab=>tab.setAttribute('aria-pressed',String(tab.dataset.type===filter)));
    one('#gallery-count').textContent='Показано '+visible.size+' из '+matched.length+' проектов';
    more.hidden=matched.length<=limit;one('#no-works').hidden=matched.length>0;
    if(updateAddress){
      const url=new URL(location.href);
      if(filter==='0')url.searchParams.delete('type');else url.searchParams.set('type',filter);
      if(q)url.searchParams.set('q',input.value.trim());else url.searchParams.delete('q');
      history.replaceState(null,'',url);
    }
  }
  function fromUrl(){
    const params=new URLSearchParams(location.search);
    const id=params.get('type');filter=tabs.some(tab=>tab.dataset.type===id)?id:'0';input.value=params.get('q')||'';limit=12;apply();
  }
  tabs.forEach(tab=>tab.addEventListener('click',()=>{filter=tab.dataset.type;limit=12;apply(true);}));
  input.addEventListener('input',()=>{limit=12;apply(true);});
  more.addEventListener('click',()=>{
    const old=many('.work-card:not([hidden])',grid).length;limit+=12;apply();
    const next=many('.work-card:not([hidden]) .work-link',grid)[old];if(next)next.focus({preventScroll:true});
  });
  one('#clear-search').addEventListener('click',()=>{filter='0';limit=12;input.value='';apply(true);input.focus();});
  window.addEventListener('popstate',fromUrl);fromUrl();
}

function brief(){
  const form=one('#brief-form');if(!form)return;
  const data=JSON.parse(one('#brief-data').textContent);
  const task=one('#task'),reference=one('#reference'),name=one('#customer-name'),contact=one('#customer-contact');
  const result=one('#brief-result'),error=one('#form-error'),summary=one('#brief-output');
  const goal=()=>one('input[name="goal"]:checked').value;
  const focus=()=>Number(one('input[name="focus"]:checked').value);
  const recommended=()=>data.goals[goal()][focus()];
  function source(id){return 'https://www.maket.ru/gallery/'+id;}
  function updateChoice(){
    const entry=recommended(), project=data.projects[entry.id], photo=one('.rec-photo img');
    one('#rec-title').textContent=project.name;one('#rec-reason').textContent=entry.why;
    one('#rec-link').href=new URL('work/'+entry.id+'/',base);
    if(photo&&project.img){photo.removeAttribute('srcset');photo.removeAttribute('sizes');photo.src=new URL(project.img,base);photo.alt=project.name;
      if(project.width&&project.height){photo.width=project.width;photo.height=project.height;}}
  }
  function showForm(){result.hidden=true;form.hidden=false;summary.textContent='';one('#copy-note').textContent='';}
  function useProject(id,withOptions){
    if(!Object.hasOwn(data.projects,id))return;
    const p=data.projects[id];showForm();
    const wants=withOptions?('Задача — '+data.goaltitles[goal()]+'. Акцент — '+data.focus[focus()]+'.\n'):'';
    task.value=wants+'Референс — «'+p.name+'»'+(p.scale?', масштаб '+p.scale:'')+'.';reference.value=source(id);
    clearError();
  }
  function clearError(){error.textContent='';many('[aria-invalid]',form).forEach(el=>{el.removeAttribute('aria-invalid');el.removeAttribute('aria-describedby');});}
  function invalid(el,message){clearError();el.setAttribute('aria-invalid','true');el.setAttribute('aria-describedby','form-error');error.textContent=message;el.focus();return false;}
  function valid(){
    if(!name.value.trim())return invalid(name,'Укажите ваше имя.');
    const val=contact.value.trim();
    const phone=/^[+\d()][+\d\s().-]*$/.test(val)&&/^\d{7,15}$/.test(val.replace(/\D/g,''));
    const mail=/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(val);
    if(!phone&&!mail)return invalid(contact,'Укажите номер телефона или адрес электронной почты.');
    if(!task.value.trim())return invalid(task,'Кратко опишите задачу для мастерской.');
    if(reference.value.trim()){
      try {const link=new URL(reference.value.trim());if(!['https:','http:'].includes(link.protocol)||!link.hostname)throw Error();}
      catch{return invalid(reference,'Укажите полную ссылку, которая начинается с https:// или http://.');}
    }
    clearError();return true;
  }
  const resetChoice=()=>{one('input[name="goal"]').checked=true;one('input[name="focus"]').checked=true;updateChoice();};
  many('.choice input').forEach(el=>el.addEventListener('change',updateChoice));
  one('#choose-reset').addEventListener('click',resetChoice);
  one('#use-recommend').addEventListener('click',()=>useProject(recommended().id,true));
  const incoming=new URLSearchParams(location.search).get('ref');
  if(incoming)useProject(incoming,false);
  form.addEventListener('input',event=>{if(event.target.getAttribute('aria-invalid')==='true')clearError();});
  form.addEventListener('submit',event=>{
    event.preventDefault();if(!valid())return;
    const lines=['Имя — '+name.value.trim(),'Контакт — '+contact.value.trim(),'Задача — '+task.value.trim()];
    if(reference.value.trim())lines.push('Референс — '+reference.value.trim());
    summary.textContent=lines.join('\n');form.hidden=true;result.hidden=false;result.focus({preventScroll:true});
  });
  one('#copy-brief').addEventListener('click',async()=>{
    try{await navigator.clipboard.writeText(summary.textContent);one('#copy-note').textContent='Бриф скопирован.';}
    catch{
      const sel=window.getSelection(),r=document.createRange();r.selectNodeContents(summary);sel.removeAllRanges();sel.addRange(r);
      one('#copy-note').textContent=document.execCommand('copy')?'Бриф скопирован.':'Текст брифа выделен для копирования.';
    }
  });
  one('#new-brief').addEventListener('click',()=>{
    form.reset();clearError();showForm();resetChoice();
    const u=new URL(location.href);u.searchParams.delete('ref');history.replaceState(null,'',u);name.focus({preventScroll:true});
  });
}

function lightbox(){
  const dialog=one('#lightbox');if(!dialog||!dialog.showModal)return;
  const photos=many('[data-lightbox]');let index=0,last;
  const prev=one('#light-prev'),next=one('#light-next');
  function set(i){
    index=Math.max(0,Math.min(photos.length-1,i));const a=photos[index],img=one('.light-image img',dialog);
    img.src=a.href;img.alt=one('img',a).alt;one('#lightbox-caption').textContent=a.dataset.caption;
    one('#light-index').textContent=(index+1)+' / '+photos.length;prev.disabled=index===0;next.disabled=index===photos.length-1;
  }
  photos.forEach((a,i)=>a.addEventListener('click',event=>{
    if(event.ctrlKey||event.metaKey||event.shiftKey||event.altKey)return;
    event.preventDefault();last=a;set(i);dialog.showModal();one('#light-close').focus();
  }));
  prev.addEventListener('click',()=>set(index-1));next.addEventListener('click',()=>set(index+1));
  one('#light-close').addEventListener('click',()=>dialog.close());
  dialog.addEventListener('click',event=>{if(event.target===dialog)dialog.close();});
  dialog.addEventListener('keydown',event=>{if(event.key==='ArrowRight'||event.key==='ArrowLeft'){event.preventDefault();set(index+(event.key==='ArrowRight'?1:-1));}});
  dialog.addEventListener('close',()=>{if(last)last.focus({preventScroll:true});});
}

navigation();interactions();assemblyScroll();gallery();brief();lightbox();
