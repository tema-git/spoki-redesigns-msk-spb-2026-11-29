const $ = (selector, root = document) => root.querySelector(selector);
const $$ = (selector, root = document) => [...root.querySelectorAll(selector)];
const reduced = matchMedia('(prefers-reduced-motion: reduce)');
const precise = matchMedia('(hover: hover) and (pointer: fine)');
const format = new Intl.NumberFormat('ru-RU');
const rub = n => format.format(n) + ' ₽';
const formatRun = n => format.format(n) + ' экз.';
let builderReset;

function navigation() {
  const toggle = $('.mobile-menu'), nav = $('#menu-drawer');
  function set(open, returnFocus = false) {
    nav.hidden = !open;
    toggle.setAttribute('aria-expanded', String(open));
    toggle.setAttribute('aria-label', open ? 'Закрыть меню' : 'Открыть меню');
    if (returnFocus) toggle.focus();
  }
  toggle.addEventListener('click', () => set(nav.hidden));
  nav.addEventListener('click', () => set(false));
  document.addEventListener('keydown', e => {
    if (e.key === 'Escape' && !nav.hidden) set(false, true);
  });
  document.addEventListener('pointerdown', e => {
    if (!nav.hidden && !e.target.closest('.mast')) set(false);
  });
  document.addEventListener('focusin', e => {
    if (!nav.hidden && !e.target.closest('.mast')) set(false);
  });
  matchMedia('(min-width: 851px)').addEventListener('change', e => { if (e.matches) set(false); });
}

function motion() {
  const magnet = $('.contacts-magnet');
  function pointerPosition(e, el) {
    const rect = el.getBoundingClientRect();
    return [(e.clientX-rect.left)/rect.width*2-1,(e.clientY-rect.top)/rect.height*2-1];
  }
  let frame = 0, current = null, pending = null;
  function clear() {
    if (current) {
      current.style.removeProperty('--rx');
      current.style.removeProperty('--ry');
      current = null;
    }
  }
  document.addEventListener('pointermove', e => {
    if (!precise.matches || reduced.matches) return;
    pending = {el:e.target.closest('.react'),clientX:e.clientX,clientY:e.clientY};
    if (frame) return;
    frame = requestAnimationFrame(() => {
      frame = 0;
      if (current !== pending.el) clear();
      if (!pending.el) return;
      current = pending.el;
      const [x,y] = pointerPosition(pending,current);
      current.style.setProperty('--rx',x.toFixed(3));
      current.style.setProperty('--ry',y.toFixed(3));
    });
  }, {passive:true});
  document.documentElement.addEventListener('pointerleave', clear);
  magnet.addEventListener('pointermove',e=>{
    if(!precise.matches||reduced.matches)return;
    const [x,y]=pointerPosition(e,magnet);
    magnet.style.setProperty('--mag-x', (x*3)+'px');
    magnet.style.setProperty('--mag-y', (y*2)+'px');
  });
  magnet.addEventListener('pointerleave',()=>{
    magnet.style.removeProperty('--mag-x');magnet.style.removeProperty('--mag-y');
  });
  const scene = $('#machine');
  if (scene) import('./scene.mjs').then(({mountScene}) => mountScene(scene));
  const stages = $$('.steps li');
  if (!stages.length) return;
  function pressSequence() {
    if (!window.gsap || !window.ScrollTrigger) return;
    gsap.registerPlugin(ScrollTrigger);
    const plates = $$('.inkplate'),fold=$('.finished-fold');
    const spread = [[-73,-38,-21],[56,-46,20],[-45,37,8],[68,35,24]];
    const clamp = n => Math.max(0,Math.min(1,n));
    const render = p => {
      const converge=1-clamp((p-.04)/.60), crease=clamp((p-.60)/.32);
      plates.forEach((sheet,i)=>{
        const [x,y,a]=spread[i];
        sheet.style.transform='translate('+x*converge+'%,'+(-50+y*converge)+'%) rotate('+(-6+a*converge)+'deg)';
      });
      fold.style.opacity=String(crease);
      fold.style.transform='translateY(-50%) rotate(-6deg) rotateY('+((1-crease)*90-crease*20)+'deg)';
      stages.forEach((li,i)=>li.classList.toggle('is-current',i === (p<.27?0:p<.65?1:2)));
    };
    gsap.matchMedia().add('(prefers-reduced-motion: no-preference)',()=>{
      const t=ScrollTrigger.create({trigger:'.press-sequence',start:'top bottom',end:'bottom 20%',onUpdate:s=>render(s.progress),onRefresh:s=>render(s.progress)});
      render(t.progress);
      return ()=>{t.kill();render(.65);};
    });
    if(reduced.matches)render(.65);
  }
  if(document.readyState==='complete')pressSequence();
  else window.addEventListener('load',pressSequence,{once:true});
}

function draftForm() {
  const form = $('#request'), success = $('#success'), choice = $('#choice'), error = $('#errors');
  const original = choice.textContent.trim();
  function setChoice(text) {choice.textContent=text;choice.hidden=!text;}
  function showForm() {success.hidden=true;form.hidden=false;error.hidden=true;}
  function choose(text) {
    showForm();setChoice(text);
    const section=$('#contacts');
    section.scrollIntoView({behavior:reduced.matches?'instant':'smooth',block:'start'});
    $('input',form).focus({preventScroll:true});
  }
  document.addEventListener('click',e=>{
    const picker=e.target.closest('[data-order]');
    if(picker)choose(picker.dataset.order);
  });
  form.addEventListener('submit', e=>{
    e.preventDefault();
    const name=form.elements.person, reply=form.elements.reply;
    const phone=reply.value.trim();
    const digits=phone.replace(/\D/g,'');
    const validPhone=/^\+?[\d()\s-]+$/.test(phone)&&digits.length>=7&&digits.length<=15;
    const validEmail=/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(phone);
    const invalid = !name.value.trim()?name:!(validPhone||validEmail)?reply:null;
    [name,reply].forEach(field=>field.removeAttribute('aria-invalid'));
    if(invalid){
      invalid.setAttribute('aria-invalid','true');
      invalid.setAttribute('aria-describedby','errors');
      error.textContent= invalid===name?'Введите имя.':'Введите телефон с кодом города или адрес электронной почты.';
      error.hidden=false;invalid.focus();return;
    }
    error.hidden=true;
    $('#result-choice').textContent=choice.textContent||'Демозаявка на индивидуальный расчёт готова.';
    form.reset();form.hidden=true;success.hidden=false;success.focus({preventScroll:true});
  });
  form.addEventListener('input',e=>{
    e.target.removeAttribute('aria-invalid');
    e.target.removeAttribute('aria-describedby');
    error.hidden=true;
  });
  $('#again').addEventListener('click',()=>{
    form.reset();setChoice(original);showForm();builderReset?.();
    form.elements.person.focus({preventScroll:true});
  });
  $('button[type=submit]',form).disabled=false;
  return {choose,setChoice};
}

function productSearch() {
  const field=$('#catalog-search');if(!field)return;
  const buttons=$$('[data-filter]'), groups=$$('.catalog-group'), empty=$('#no-products');
  let group='all';
  const norm = s => s.toLocaleLowerCase('ru').replaceAll('ё','е').trim();
  function filter(){
    const term=norm(field.value);let total=0;
    groups.forEach(box=>{
      let count=0;
      $$('.catalog-card',box).forEach(card=>{
        const visible=(group==='all'||group===box.dataset.group)&&norm(card.dataset.term).includes(term);
        card.hidden=!visible;if(visible)count++;
      });
      box.hidden=!count;total+=count;
    });
    buttons.forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.filter===group)));
    empty.hidden=total>0;
  }
  field.addEventListener('input',filter);
  buttons.forEach(b=>b.addEventListener('click',()=>{group=b.dataset.filter;filter();}));
  $('#clear-search').addEventListener('click',()=>{group='all';field.value='';filter();field.focus();});
}

function lightbox() {
  const dialog=$('.lightbox');if(!dialog)return;
  let opener;
  document.addEventListener('click',e=>{
    const b=e.target.closest('.photo-open');if(!b||dialog.open)return;
    const source=$('img',b);if(!source)return;
    opener=b;
    const img=$('img',dialog);img.src=source.currentSrc||source.src;img.alt=source.alt;
    $('figcaption',dialog).textContent=b.dataset.caption||source.alt;
    dialog.showModal();$('.dismiss',dialog).focus();
  });
  $('.dismiss',dialog).addEventListener('click',()=>dialog.close());
  dialog.addEventListener('click',e=>{if(e.target===dialog)dialog.close();});
  dialog.addEventListener('close',()=>{opener?.focus({preventScroll:true});});
}

async function editionBuilder(form) {
  const area = $('#konstruktor');if(!area)return;
  const {editions} = await import('./editions.js');
  const state={kind:'gazeta',variant:0,qty:10000,view:'cover'};
  let attached=false;
  const params=new URLSearchParams(location.search);
  if(Object.hasOwn(editions,params.get('izdanie')))state.kind=params.get('izdanie');
  const presets = () => editions[state.kind].variants;
  if(params.has('variant')&&presets()[+params.get('variant')])state.variant=+params.get('variant');
  const variant=()=>presets()[state.variant];
  const qtyList=()=>variant().prices.map(([n])=>n);
  if(qtyList().includes(+params.get('tirazh')))state.qty=+params.get('tirazh');
  if(!qtyList().includes(state.qty))state.qty=qtyList()[0];
  const proof = $('#proofstage'), name = $('#edition-name');
  function radios(id,entries,selected) {
    const box=$('#'+id);
    const labels=entries.map(([value,caption])=>{
      const label=document.createElement('label');label.className='chip';
      const radio=document.createElement('input');radio.type='radio';radio.name=id;radio.value=String(value);radio.checked=value===selected;
      const text=document.createElement('span');text.textContent=caption;
      label.append(radio,text);return label;
    });
    box.replaceChildren(...labels);
  }
  function summary() {
    const price=variant().prices.find(([n])=>n===state.qty)[1];
    const title=name.value.trim();
    return [editions[state.kind].name+(title?' «'+title+'»':''),...variant().specs,formatRun(state.qty),'ориентир '+rub(price)].join(' · ');
  }
  function sync(){
    const v=variant(),ed=editions[state.kind];
    const price=v.prices.find(([n])=>n===state.qty)[1];
    const formatName=v.specs[0].replace(/^Формат\s+/i,'');
    const pageCount=v.specs.join(' ').match(/(\d+)\s+(?:полос|страниц)/)?.[1];
    $('#spec').textContent=v.specs.join(' · ');
    $('#amount').textContent=rub(price);
    $$('[data-print-name]',proof).forEach(x=>x.textContent=name.value.trim()||'Печатное дело');
    $('[data-print-kind]',proof).textContent=ed.name;
    $('[data-print-format]',proof).textContent=formatName;
    proof.dataset.kind=state.kind;proof.dataset.view=state.view;
    proof.classList.toggle('long-title',name.value.trim().length>22);
    proof.style.setProperty('--book-depth',Math.min(12,1+Number(pageCount||8)*.065)+'px');
    proof.dataset.binding=v.specs.some(x=>/скоб/i.test(x))?'staples':v.specs.some(x=>/кле|проклей/i.test(x))?'glue':'fold';
    if(attached)form.setChoice(summary());
    $$('.proof-switch button',proof).forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.view===state.view)));
    $('#proof-caption').textContent=[ed.name, formatName, pageCount?pageCount+' полос':'', state.view==='cover'?'обложка':'разворот, с. 2–3'].filter(Boolean).join(' · ');
  }
  function renderQuantities(){
    if(!qtyList().includes(state.qty))state.qty=qtyList()[0];
    radios('quantities',qtyList().map(n=>[n,format.format(n)]),state.qty);sync();
  }
  function renderVariants() {
    const v=presets();$('#variants-field').hidden=v.length===1;
    radios('variants',v.map((p,i)=>[i,p.specs.join(' ').match(/\d+\s+(?:полос[а-я]*|страниц[а-я]*)/i)?.[0]||p.specs[0]]),state.variant);
    renderQuantities();
  }
  function renderAll(){
    radios('kinds',Object.entries(editions).map(([key,ed])=>[key,ed.name]),state.kind);
    renderVariants();
  }
  function reset() {
    attached=false;
    Object.assign(state,{kind:'gazeta',variant:0,qty:10000,view:'cover'});
    name.value='Печатное дело';renderAll();
  }
  area.addEventListener('change',e=>{
    const input=e.target;
    if(input.name==='kinds'){
      state.kind=input.value;state.variant=0;renderVariants();
    }else if(input.name==='variants'){
      state.variant=Number(input.value);renderQuantities();
    }else if(input.name==='quantities'){state.qty=Number(input.value);sync();}
  });
  name.addEventListener('input',sync);
  $$('.proof-switch button',proof).forEach(b=>b.addEventListener('click',()=>{state.view=b.dataset.view;sync();}));
  $('#carry').addEventListener('click',()=>{
    attached=true;form.choose(summary());
  });
  $('#reset-builder').addEventListener('click',()=>{reset();form.setChoice('');});
  builderReset=reset;renderAll();
}
navigation();
const form=draftForm();
productSearch();
lightbox();
motion();
editionBuilder(form);
