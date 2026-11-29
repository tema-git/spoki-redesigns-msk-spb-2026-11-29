const $ = (selector, root=document) => root.querySelector(selector);
const $$ = (selector, root=document) => [...root.querySelectorAll(selector)];
const motion = matchMedia('(prefers-reduced-motion: reduce)');
const pointer = matchMedia('(hover: hover) and (pointer: fine)');

const toggle = $('.menu-toggle');
const menu = $('#mobile-menu');
function setMenu(open, restore=false) {
  menu.hidden = !open;
  toggle.setAttribute('aria-expanded',String(open));
  toggle.setAttribute('aria-label',open?'Закрыть меню':'Открыть меню');
  if(restore)toggle.focus();
}
toggle.addEventListener('click',()=>setMenu(menu.hidden));
menu.addEventListener('click',event=>{if(event.target.closest('a'))setMenu(false);});
document.addEventListener('pointerdown',event=>{if(!menu.hidden&&!event.target.closest('.mast'))setMenu(false);});
document.addEventListener('keydown',event=>{if(event.key==='Escape'&&!menu.hidden)setMenu(false,true);});
matchMedia('(max-width:860px)').addEventListener('change',event=>{if(!event.matches)setMenu(false);});
document.addEventListener('focusin',event=>{if(!menu.hidden&&!event.target.closest('.mast'))setMenu(false);});
for(const a of $$('.desktop-nav a,.mobile-nav a')){
  if(new URL(a.href).pathname===location.pathname&&!new URL(a.href).hash)a.setAttribute('aria-current','page');
}

const magnetic=$('.contact-button');
magnetic.addEventListener('pointermove',event=>{
  if(!pointer.matches||motion.matches)return;
  const r=magnetic.getBoundingClientRect();
  magnetic.style.setProperty('--mx',((event.clientX-r.left)/r.width-.5)*7+'px');
  magnetic.style.setProperty('--my',((event.clientY-r.top)/r.height-.5)*5+'px');
});
magnetic.addEventListener('pointerleave',()=>{magnetic.style.removeProperty('--mx');magnetic.style.removeProperty('--my');});
let hoverFrame=0,hoverEvt=null;
document.addEventListener('pointermove',event=>{
  if(!pointer.matches||motion.matches)return;
  const target=event.target.closest('.reactive');
  if(!target)return;
  hoverEvt={target,x:event.clientX,y:event.clientY};
  if(!hoverFrame)hoverFrame=requestAnimationFrame(()=>{
    hoverFrame=0;const {target,x,y}=hoverEvt,r=target.getBoundingClientRect();
    target.style.setProperty('--x',((x-r.left)/r.width*100)+'%');
    target.style.setProperty('--y',((y-r.top)/r.height*100)+'%');
  });
},{passive:true});

const stage=$('#stand-stage');
if(stage){
  const positions=$$('.segmented button');
  positions.forEach(button=>button.addEventListener('click',()=>{
    const open=button.dataset.open==='true';
    positions.forEach(item=>item.setAttribute('aria-pressed',String(item===button)));
    stage.dataset.open=String(open);
    stage.setAttribute('aria-label','Объёмная модель телескопической трибуны, '+(open?'ряды разложены':'ряды сложены'));
    stage.dispatchEvent(new CustomEvent('stand-position',{detail:{open}}));
  }));
  import(new URL(stage.dataset.scene,document.baseURI).href).then(({mountScene})=>mountScene(stage));
}

const mechanism=$('#transformation');
if(mechanism){
  const tiers=$$('.moving-tier',mechanism);
  let pending=0, visible=false;
  function paintSection(){
    pending=0;
    const r=mechanism.getBoundingClientRect();
    const progress=motion.matches?0:Math.min(1,Math.max(0,(innerHeight-r.top)/(innerHeight*.78+Math.min(r.height,innerHeight)*.34)));
    const clean=progress*progress*(3-2*progress);
    tiers.forEach(row=>{
      const i=Number(row.dataset.i);
      const step=Math.min(1,Math.max(0,clean*1.27-i*.062));
      row.setAttribute('transform','translate('+(i*39+(4-i)*35*step).toFixed(2)+',0)');
    });
  }
  function schedule(){if(!pending&&visible)pending=requestAnimationFrame(paintSection);}
  const observer=new IntersectionObserver(entries=>{visible=entries[0].isIntersecting;if(visible)schedule();},{rootMargin:'10% 0px'});
  observer.observe(mechanism);
  window.addEventListener('scroll',schedule,{passive:true});window.addEventListener('resize',schedule);
  motion.addEventListener('change',paintSection);paintSection();
}

const dialog=$('#photo-dialog');
let openingLink=null;
document.addEventListener('click',event=>{
  const link=event.target.closest('[data-photo]');
  if(!link || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey || !dialog.showModal)return;
  event.preventDefault();openingLink=link;
  const photo=$('#full-photo'),thumb=link.querySelector('img');
  const w=Number(thumb.getAttribute('width')),h=Number(thumb.getAttribute('height'));
  if(w>0&&h>0)photo.style.width='min('+Math.min(1600,Math.round(w*1.85))+'px, calc(100vw - 36px), calc((100dvh - 135px) * '+(w/h)+'))';
  photo.src=link.href;photo.alt=link.dataset.caption;
  $('#photo-caption').textContent=link.dataset.caption;
  document.body.classList.add('photo-open');dialog.showModal();$('.lightbox-x').focus({preventScroll:true});
});
$('.lightbox-x').addEventListener('click',()=>dialog.close());
dialog.addEventListener('click',event=>{if(event.target===dialog||event.target.classList.contains('lightbox-inner'))dialog.close();});
dialog.addEventListener('close',()=>{document.body.classList.remove('photo-open');$('#full-photo').removeAttribute('src');openingLink?.focus({preventScroll:true});openingLink=null;});

const configs={
  hall:{label:'Спортивный или зрительный зал',uses:[
    ['floor','Освобождать пол после событий','telescope'],['permanent','Оставить постоянные места','stationary'],
    ['move','Перемещать готовые секции','mobile'],['compact','Хранить модули вместе','nested'],
    ['hinge','Складывать шарнирные ряды','hinged'],['event','Собирать к мероприятию','wedge']]},
  outdoor:{label:'Открытая площадка',uses:[
    ['permanent','Оставить постоянные места','stationary'],['season','Демонтировать по сезону','sectional'],
    ['event','Собирать к мероприятию','wedge'],['move','Перемещать готовые секции','mobile']]},
  slope:{label:'Площадка на склоне',uses:[
    ['relief','Использовать рельеф','slope'],['event','Поставить временные секции','wedge']]}
};
const recommendations={
  telescope:['Телескопическая трибуна','Секции можно раскрыть на нужное число рядов, а после мероприятия сдвинуть и освободить зал.','teleskopicheskie'],
  stationary:['Стационарная трибуна','Ряды остаются на месте. Для проекта потребуются размеры площадки и сведения об основании.','stacionarnye'],
  mobile:['Мобильная трибуна','Секции на колёсах можно перемещать и парковать отдельно. Укажите, где предстоит хранить модули.','mobilnye'],
  nested:['Трибуна-матрёшка','Модули вкатываются друг в друга. Укажите доступное место для хранения и желаемый тип сидений.','matreshka'],
  hinged:['Шарнирная трибуна','Ряды складываются с помощью шарнирной конструкции. Для подбора важны свободное место у стены и план зала.','sharnirnye'],
  wedge:['Клиновая трибуна','Клиновые соединения подходят для монтажа временных секторов. Укажите план площадки, основание и сроки мероприятия.','klinovye'],
  sectional:['Сборно-разборная трибуна','Болтовые соединения позволяют разобрать и перенести секции. Укажите место установки и условия демонтажа.','sborno-razbornye'],
  slope:['Трибуна на естественном склоне','Для посадочных рядов используют существующий рельеф. Для расчёта подготовьте размеры и профиль участка.','na-sklone']
};
const equipmentLabels={gym:'Гимнастическое оборудование',sport:'Оборудование для игровых видов спорта',outdoor:'Уличные спорткомплексы',ice:'Хоккейная коробка',maf:'Малые архитектурные формы',kids:'Спортивные товары для детей',fitness:'Тренажёры для дома и офиса',furniture:'Офисная мебель'};
function node(tag,text,cls=''){const el=document.createElement(tag);if(cls)el.className=cls;el.textContent=text;return el;}

const request=$('#request-form'), note=$('#request-description'), done=$('#request-done');
let transferred='';
function editRequest(){
  done.hidden=true;request.hidden=false;
}
function goRequest(text){
  editRequest();note.value=text;note.removeAttribute('aria-invalid');$('#form-error').hidden=true;transferred=text;
  if(location.hash!=='#contacts')location.hash='contacts';
  request.scrollIntoView({block:'start'});
  request.querySelector('#person').focus({preventScroll:true});
}
if(request){
  const query=new URLSearchParams(location.search),type=query.get('type'),item=query.get('equipment');
  if(Object.hasOwn(recommendations,type))note.value='Интересует '+recommendations[type][0].toLowerCase()+'. ';
  if(Object.hasOwn(equipmentLabels,item))note.value='Нужен расчёт по разделу «'+equipmentLabels[item]+'». ';
  function formError(field,message){
    field.setAttribute('aria-invalid','true');field.setAttribute('aria-describedby','form-error');
    const error=$('#form-error');error.textContent=message;error.hidden=false;field.focus();return false;
  }
  request.addEventListener('input',event=>{
    event.target.removeAttribute('aria-invalid');event.target.removeAttribute('aria-describedby');
    $('#form-error').hidden=true;
  });
  request.addEventListener('submit',event=>{
    event.preventDefault();
    const person=$('#person'),channel=$('#channel'),value=channel.value.trim();
    if(!person.value.trim())return formError(person,'Введите имя, чтобы завершить демозаявку.');
    const phone=/^\+?[\d\s().-]+$/.test(value)&&/^\d{7,15}$/.test(value.replace(/\D/g,''));
    const email=/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);
    if(!(phone||email))return formError(channel,'Введите номер телефона с кодом города или адрес электронной почты.');
    if(!note.value.trim())return formError(note,'Опишите площадку или перенесите результат подбора в заявку.');
    request.reset();transferred='';$('#form-error').hidden=true;request.hidden=true;done.hidden=false;
    done.focus({preventScroll:true});
  });
  $('#another-request').addEventListener('click',()=>{request.reset();note.value='';transferred='';editRequest();$('#person').focus({preventScroll:true});});
}

const picker=$('#picker-form');
if(picker){
  const options=$('#use-choices'),body=$('#pick-body'),controls=$('.result-controls'),initial=body.innerHTML;
  let selection=null;
  const place=()=>picker.elements.place.value;
  function optionsForPlace(){
    options.replaceChildren();
    configs[place()].uses.forEach(([id,label],i)=>{
      const wrap=node('label',''),radio=document.createElement('input');
      radio.type='radio';radio.name='use';radio.value=id;radio.checked=!i;
      wrap.append(radio,node('span',label));options.append(wrap);
    });
  }
  function clearResult(){
    // Leave a manually edited brief intact. An unchanged auto-filled draft follows the current selection.
    if(transferred&&note.value===transferred){note.value='';transferred='';}
    selection=null;controls.hidden=true;body.innerHTML=initial;
  }
  function showResult(){
    const group=configs[place()], choice=group.uses.find(([id])=>id===picker.elements.use.value);
    if(!choice)return;
    const entry=recommendations[choice[2]],count=$('#seats').value.trim();
    const inflection=new Intl.PluralRules('ru').select(Number(count));
    const unit=inflection==='one'?'место':inflection==='few'?'места':'мест';
    const capacity=count?'Желаемая вместимость — '+Number(count).toLocaleString('ru-RU')+' '+unit+'.':'Вместимость предстоит уточнить.';
    selection=group.label+'. '+choice[1]+'. '+capacity+' Интересует '+entry[0].toLowerCase()+'.';
    body.replaceChildren(node('h3',entry[0]),node('p',entry[1]),node('p',group.label+'. '+capacity,'result-details'));
    const details=node('a','','link');details.href=entry[2]+'.html';
    details.append(node('span','Конструкция и примеры'),$('#transfer .arrow').cloneNode(true));
    body.append(details);controls.hidden=false;
  }
  picker.addEventListener('change',event=>{if(event.target.name==='place')optionsForPlace();clearResult();});
  $('#seats').addEventListener('input',clearResult);
  picker.addEventListener('submit',event=>{event.preventDefault();if(picker.reportValidity())showResult();});
  $('#transfer').addEventListener('click',()=>{if(selection)goRequest(selection);});
  $('#reset-picker').addEventListener('click',()=>{picker.reset();optionsForPlace();clearResult();picker.elements.place[0].focus();});
  optionsForPlace();
}

