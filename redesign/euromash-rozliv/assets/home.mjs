import {mountScene} from './carousel.mjs';
const one=(s,root=document)=>root.querySelector(s),many=(s,root=document)=>Array.from(root.querySelectorAll(s));
const modelsPromise=fetch(new URL('./models.json',import.meta.url)).then(r=>r.json());
let disposeScene=mountScene(one('#carousel'));
window.addEventListener('pagehide',()=>{disposeScene?.();disposeScene=null;});
window.addEventListener('pageshow',()=>{if(!disposeScene)disposeScene=mountScene(one('#carousel'));});

const process=one('[data-process]'),reduced=matchMedia('(prefers-reduced-motion:reduce)');
const bottle=one('[data-bottle]',process),liquid=one('[data-liquid]',process),lid=one('[data-lid]',process),stream=one('[data-stream]',process);
const steps=many('.process-steps li',process);
let raf=0,inView=true;
const clamp=x=>Math.max(0,Math.min(1,x));
function processFrame(){
  raf=0;const r=process.getBoundingClientRect();
  const p=reduced.matches?1:clamp((innerHeight*.98-r.top)/(r.height+innerHeight*.52));
  const travel=(start,end,progress)=>start+(end-start)*clamp(progress);
  const x=p<.31?travel(117,307,p/.31):p<.53?307:p<.73?travel(307,488,(p-.53)/.2):p<.84?488:travel(488,571,(p-.84)/.16);
  bottle.setAttribute('transform','translate('+x.toFixed(2)+' 166)');
  liquid.setAttribute('y',String(-2-clamp((p-.31)/.22)*46));
  stream.setAttribute('opacity',p>.31&&p<.52?'1':'0');
  lid.setAttribute('opacity',p>.68?'1':'0');
  lid.setAttribute('transform','translate(0 '+(-18*(1-clamp((p-.71)/.12))).toFixed(2)+')');
  process.dataset.progress=p.toFixed(3);
  const step=p<.31?0:p<.69?1:2;
  steps.forEach((el,i)=>el.classList.toggle('active',i===step));
}
function schedule(){if(inView&&!raf)raf=requestAnimationFrame(processFrame);}
new IntersectionObserver(entries=>{inView=entries[0].isIntersecting;if(inView)schedule();}).observe(process);
window.addEventListener('resize',schedule,{passive:true});window.addEventListener('scroll',schedule,{passive:true});reduced.addEventListener('change',schedule);schedule();

const form=one('#request-form'),success=one('.form-success'),attachment=one('[data-attached]');
const nameInput=one('#name'),emailInput=one('#email'),attach=one('[data-attach]'),reset=one('[data-compare-reset]');
const status=one('[data-choice-status]'),detail=one('[data-choice-detail]'),modelMap=await modelsPromise;
const tabs=many('[data-pair]'),panels=many('[data-pair-panel]'),picks=many('[data-pick]');
let pair='0',choice='',attached='',other='';
function summary(id){
  const m=modelMap[id];if(!m)return '';
  return (m.sold?'Подбор аналога. ':'')+[m.name,m.tare,m.speed].filter(Boolean).join(' · ');
}
function forgetParam(){
  const url=new URL(location.href);if(!url.searchParams.has('model'))return;
  url.searchParams.delete('model');history.replaceState(history.state,'',url);
}
function showAttachment(id='',alternative=''){
  attached=id;other=alternative;attachment.hidden=!id;
  const text=id?summary(id)+(alternative?'. В сравнении с '+modelMap[alternative].name+'.':''):'';
  one('[data-attached-text]').textContent=text;
  if(!id)forgetParam();
}
function paint(){
  tabs.forEach(t=>t.setAttribute('aria-pressed',String(t.dataset.pair===pair)));
  panels.forEach(p=>{p.hidden=p.dataset.pairPanel!==pair;});
  picks.forEach(b=>{
    const on=b.dataset.pick===choice&&!b.closest('[data-pair-panel]').hidden;
    b.setAttribute('aria-pressed',String(on));one('.pick-text',b).textContent=on?'Модель выбрана':'Выбрать модель';
  });
  reset.hidden=!choice;attach.disabled=!choice;
  status.textContent=choice?modelMap[choice].name:'Выберите одну из двух моделей';
  detail.textContent=choice?[modelMap[choice].tare,modelMap[choice].speed].join(' · '):'В запрос попадут её название, тара и производительность.';
}
tabs.forEach(t=>t.addEventListener('click',()=>{
  if(t.dataset.pair===pair)return;
  pair=t.dataset.pair;choice='';showAttachment();paint();
}));
picks.forEach(b=>b.addEventListener('click',()=>{
  if(attached&&attached!==b.dataset.pick)showAttachment();
  choice=b.dataset.pick;paint();
}));
reset.addEventListener('click',()=>{choice='';showAttachment();paint();one('[data-pick]',panels.find(p=>!p.hidden)).focus({preventScroll:true});});
function goForm(){
  form.hidden=false;success.hidden=true;
  history.replaceState(history.state,'','#contacts');
  form.scrollIntoView({block:'start',behavior:'instant'});nameInput.focus({preventScroll:true});
}
attach.addEventListener('click',()=>{
  if(!choice)return;
  const visible=panels.find(p=>!p.hidden),alt=many('[data-pick]',visible).find(b=>b.dataset.pick!==choice)?.dataset.pick||'';
  showAttachment(choice,alt);goForm();
});
one('[data-remove]').addEventListener('click',()=>{showAttachment();choice='';paint();nameInput.focus({preventScroll:true});});
const valid=(field,show)=>{
  let msg='';
  if(field===nameInput&&field.value.trim().length<2)msg='Введите имя, минимум два символа.';
  if(field===emailInput&&(!field.value.trim()||field.validity.typeMismatch))msg='Введите рабочую почту, например name@company.ru.';
  if(show){
    one('#'+field.id+'-error').textContent=msg;field.setAttribute('aria-invalid',String(!!msg));
    field.setAttribute('aria-describedby',field.id+'-error');
  }
  return !msg;
};
for(const field of [nameInput,emailInput]){
  field.addEventListener('input',()=>{if(field.hasAttribute('aria-invalid'))valid(field,true);});
}
form.addEventListener('submit',e=>{
  e.preventDefault();const invalid=[nameInput,emailInput].filter(f=>!valid(f,true));
  if(invalid.length){invalid[0].focus();return;}
  one('[data-summary]').textContent=attached?'Выбранное оборудование. '+summary(attached)+(other?'. В сравнении с '+modelMap[other].name+'.':''):'Запрос на подбор оборудования подготовлен.';
  form.reset();form.hidden=true;success.hidden=false;
  success.scrollIntoView({block:'nearest',behavior:'instant'});success.focus({preventScroll:true});
});
one('[data-again]').addEventListener('click',()=>{
  form.reset();
  [nameInput,emailInput].forEach(f=>{f.removeAttribute('aria-invalid');one('#'+f.id+'-error').textContent='';});
  pair='0';choice='';showAttachment();paint();goForm();
});
one('#submit-request').disabled=false;
const fromURL=new URL(location.href).searchParams.get('model');
if(fromURL&&Object.hasOwn(modelMap,fromURL)){
  const panel=picks.find(b=>b.dataset.pick===fromURL)?.closest('[data-pair-panel]');
  if(panel){pair=panel.dataset.pairPanel;choice=fromURL;}
  showAttachment(fromURL);if(location.hash==='#contacts')requestAnimationFrame(goForm);
}
paint();
