(() => {
  'use strict';
  const $ = (selector, scope = document) => scope.querySelector(selector);
  const $$ = (selector, scope = document) => Array.from(scope.querySelectorAll(selector));
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  const finePointer = matchMedia('(hover:hover) and (pointer:fine)');
  const menuButton = $('.menu-key');
  const menu = $('#full-menu');

  function closeMenu(restore = false) {
    menu.hidden = true;
    menuButton.setAttribute('aria-expanded', 'false');
    menuButton.setAttribute('aria-label', 'Открыть меню');
    if (restore) menuButton.focus({preventScroll:true});
  }
  menuButton.addEventListener('click', () => {
    const opening = menu.hidden;
    if (!opening) return closeMenu();
    menu.hidden = false;
    menuButton.setAttribute('aria-expanded', 'true');
    menuButton.setAttribute('aria-label', 'Закрыть меню');
  });
  document.addEventListener('keydown', event => {
    if (event.key === 'Escape' && !menu.hidden) closeMenu(true);
  });
  document.addEventListener('pointerdown', event => {
    if (!menu.hidden && !event.target.closest('.site-header')) closeMenu();
  });
  menu.addEventListener('click', event => { if (event.target.closest('a')) closeMenu(); });
  document.addEventListener('focusin', event => { if (!menu.hidden && !event.target.closest('.site-header')) closeMenu(); });

  const magnet = $('.head-contact');
  let lastArt = null, pointerFrame = 0, currentPointer;
  function clearArt() {
    if (!lastArt) return;
    for (const prop of ['--ax','--ay','--rx','--ry','--mx','--my']) lastArt.style.removeProperty(prop);
    lastArt = null;
  }
  function drawPointer() {
    pointerFrame = 0;
    const {node,x,y} = currentPointer;
    if (node !== lastArt) clearArt();
    if (!node || motion.matches || !finePointer.matches) return;
    const r = node.getBoundingClientRect(), px = (x-r.left)/r.width*2-1, py = (y-r.top)/r.height*2-1;
    lastArt = node;
    if (node === magnet) {
      node.style.setProperty('--mx', (px*3.5).toFixed(2)+'px');
      node.style.setProperty('--my', (py*2.3).toFixed(2)+'px');
    } else {
      node.style.setProperty('--ax', (px*3.8).toFixed(2)+'px');
      node.style.setProperty('--ay', (py*3.1).toFixed(2)+'px');
      node.style.setProperty('--rx', (-py*3.6).toFixed(2)+'deg');
      node.style.setProperty('--ry', (px*4.4).toFixed(2)+'deg');
    }
  }
  document.addEventListener('pointermove', event => {
    if (event.pointerType === 'touch' || !finePointer.matches || motion.matches) return;
    const node = event.target.closest('.art-hover,.head-contact,.selection-output,.form-area');
    if (!node && !lastArt) return;
    currentPointer={node,x:event.clientX,y:event.clientY};
    if (!pointerFrame) pointerFrame=requestAnimationFrame(drawPointer);
  }, {passive:true});
  document.documentElement.addEventListener('pointerleave',clearArt);
  motion.addEventListener('change',clearArt);

  const hero = $('#hero-scene');
  if (hero) {
    const moduleUrl = new URL('assets/chiller.mjs?v=36bce7883907',new URL(document.body.dataset.base,document.baseURI));
    import(moduleUrl.href).then(module => {
      const unmount=module.mountScene(hero);
      window.addEventListener('pagehide', event => { if (!event.persisted) unmount(); },{once:true});
    }).catch(() => { hero.classList.remove('is-mounted'); });
  }
  const cycle = $('#cycle');
  if (cycle) {
    const parts=$$('.flow-paths path',cycle), nodes=$$('.machine-node',cycle);
    let ticking=false, seen=false;
    function drawCycle() {
      ticking=false;
      const rect=cycle.getBoundingClientRect();
      const p=motion.matches?1:Math.max(0,Math.min(1,(innerHeight-rect.top)/(innerHeight*.65+rect.height*.48)));
      parts.forEach((part,i) => {
        const local=Math.max(0,Math.min(1,p*2.22-i*.60));
        part.style.setProperty('--flow',local.toFixed(4));
      });
      nodes.forEach((node,i) => {
        const unbuilt=1-Math.max(0,Math.min(1,p*1.55-i*.16));
        node.style.setProperty('--node-x',([-44,0,46][i]*unbuilt).toFixed(2)+'px');
        node.style.setProperty('--node-y',([15,-35,19][i]*unbuilt).toFixed(2)+'px');
      });
    }
    function queueCycle(){if(seen&&!ticking){ticking=true;requestAnimationFrame(drawCycle);}}
    new IntersectionObserver(([entry])=>{seen=entry.isIntersecting;if(seen)queueCycle();},{rootMargin:'60px'}).observe(cycle);
    window.addEventListener('scroll',queueCycle,{passive:true});
    window.addEventListener('resize',queueCycle,{passive:true});
    motion.addEventListener('change',drawCycle);
    drawCycle();
  }

  const request=$('.request-form');
  if (request) {
    const fields=request.elements,success=$('.success',request.parentElement);
    const formAlert=$('.form-alert',request);
    function mark(field,message) {
      if (!field) return;
      const error=$('#error-'+field.name);
      if(error) error.textContent=message;
      if(message)field.setAttribute('aria-invalid','true');else field.removeAttribute('aria-invalid');
    }
    request.addEventListener('input',event=>{
      if(event.target.matches('input,textarea'))mark(event.target,'');
      formAlert.textContent='';
    });
    const fromItem=new URLSearchParams(location.search).get('item');
    if (fromItem) fields.message.value='Интересует '+fromItem.slice(0,350)+'. ';
    $('button[type=submit]',request).disabled=false;
    request.addEventListener('submit',event=>{
      event.preventDefault();
      const phone=fields.phone.value.trim();
      const validation=[
        [fields.name,fields.name.value.trim().length<2?'Укажите имя, не короче двух букв.':''],
        [fields.email,!fields.email.value.trim()||!fields.email.validity.valid?'Введите адрес электронной почты.':''],
        [fields.phone,phone&&(!/^[+\d\s().-]+$/.test(phone)||phone.replace(/\D/g,'').length<6)?'Проверьте номер телефона или оставьте поле пустым.':''],
        [fields.message,fields.message.value.trim().length<4?'Кратко опишите вашу задачу.':'']
      ];
      validation.forEach(([field,message])=>mark(field,message));
      const invalid=validation.find(([,message])=>message);
      if(invalid){formAlert.textContent='Проверьте отмеченные поля.';invalid[0].focus();return;}
      formAlert.textContent='';
      $('.summary-text',success).textContent=fields.message.value.trim();
      $('.draft-mail',success).href='mailto:info@cooltech.ru?subject='+encodeURIComponent('Запрос на подбор оборудования')+'&body='+encodeURIComponent(fields.message.value.trim());
      request.hidden=true;success.hidden=false;success.focus();
    });
    $('.again',success).addEventListener('click',()=>{
      request.reset();
      $$('.request-form [aria-invalid]').forEach(field=>mark(field,''));
      $('.summary-text',success).textContent='';
      $('.draft-mail',success).href='mailto:info@cooltech.ru';
      success.hidden=true;request.hidden=false;fields.name.focus();
    });
  }

  const selector=$('#selection');
  if (selector) {
    const resultBox=$('#selection-output'),base=$('.initial-result'),apply=$('#apply-choice'),status=$('#selection-status');
    const options={food:[['water','Вода'],['glycol','Этиленгликоль']],ice:[['glycol','Этиленгликоль'],['other','Другая или пока неизвестна']]};
    const titles={dairy:'CTX CH Sl146',glycol:'CoolPac 104 S-C',custom:'Чиллерная установка КУЛТЕК'};
    const selected=name=>selector.querySelector('input[name="'+name+'"]:checked')?.value;
    let current=null,inserted='';
    function clearResult(){
      current=null;base.hidden=false;apply.hidden=true;
      $$('.select-result',resultBox).forEach(el=>el.hidden=true);
      status.textContent='';
    }
    function mediaChoices(){
      const list=$('#medium-options');list.replaceChildren();
      options[selected('application')].forEach(([value,title],index)=>{
        const label=document.createElement('label');label.className='opt';
        const input=document.createElement('input');input.type='radio';input.name='medium';input.value=value;input.checked=index===0;
        const span=document.createElement('span');span.textContent=title;
        label.append(input,span);list.append(label);
      });
      clearResult();
    }
    mediaChoices();
    selector.addEventListener('change',event=>{
      if(event.target.name==='application')mediaChoices();else if(event.target.name==='medium')clearResult();
    });
    $('#show-result').addEventListener('click',()=>{
      const value=selected('medium');
      current=value==='water'?'dairy':value==='glycol'?'glycol':'custom';
      base.hidden=true;
      $$('.select-result',resultBox).forEach(el=>el.hidden=el.dataset.result!==current);
      apply.hidden=false;status.textContent='Оборудование для запроса — '+titles[current]+'.';
    });
    $('#reset-choice').addEventListener('click',()=>{
      selector.querySelector('[value=food]').checked=true;mediaChoices();
      if(inserted&&request?.elements.message.value.trim()===inserted.trim())request.elements.message.value='';
      inserted='';status.textContent='Подбор сброшен.';
      selector.querySelector('[value=food]').focus({preventScroll:true});
    });
    apply.addEventListener('click',()=>{
      if(!current||!request)return;
      const formMessage=request.elements.message;
      const app=selected('application')==='ice'?'ледовая арена':'пищевое производство';
      const medium=options[selected('application')].find(([value])=>value===selected('medium'))[1].toLowerCase();
      const line='Прошу подобрать чиллер. Объект — '+app+'. Среда охлаждения — '+medium+'. Ориентир — '+titles[current]+'.';
      const existing=formMessage.value;
      if(!existing.trim()||existing.trim()===inserted.trim()) formMessage.value=line;
      else if(inserted&&existing.includes(inserted))formMessage.value=existing.replace(inserted,line);
      else if(!existing.includes(line))formMessage.value=line+'\n'+existing;
      inserted=line;
      request.hidden=false;$('.success',request.parentElement).hidden=true;
      $('#contacts').scrollIntoView({behavior:motion.matches?'instant':'smooth',block:'start'});
      request.elements.name.focus({preventScroll:true});
      status.textContent='Выбор добавлен в поле «Задача».';
    });
  }

  $$('.collection').forEach(collection=>{
    const cards=$$('.tile',collection),input=$('.filter-query',collection),filterKeys=$$('[data-filter]',collection);
    const more=$('.load-more',collection),empty=$('.empty',collection),count=$('.result-count',collection);
    const pageSize=Number(collection.dataset.limit||12);
    let limit=pageSize,filter='all';
    const normalize=text=>text.toLocaleLowerCase('ru').replace(/ё/g,'е').trim();
    function refresh(){
      const query=normalize(input?.value||'');
      const matches=cards.filter(el=>(filter==='all'||el.dataset.family===filter)&&normalize(el.dataset.search).includes(query));
      const selected=new Set(matches.slice(0,limit));cards.forEach(el=>el.hidden=!selected.has(el));
      more.hidden=matches.length<=limit;empty.hidden=matches.length!==0;
      if(count)count.textContent=matches.length+' '+decline(matches.length);
    }
    function decline(n){const last=n%10,hundred=n%100;if(hundred>=11&&hundred<=14)return 'позиций';if(last===1)return 'позиция';if(last>1&&last<5)return 'позиции';return 'позиций';}
    input?.addEventListener('input',()=>{limit=pageSize;refresh();});
    filterKeys.forEach(key=>key.addEventListener('click',()=>{
      filter=key.dataset.filter;limit=pageSize;
      filterKeys.forEach(el=>el.setAttribute('aria-pressed',String(el===key)));refresh();
    }));
    more.addEventListener('click',()=>{
      const old=new Set(cards.filter(el=>!el.hidden));limit+=pageSize;refresh();
      const next=cards.find(el=>!el.hidden&&!old.has(el));if(next)next.focus({preventScroll:true});
    });
    $('.clear-search',collection).addEventListener('click',()=>{
      if(input)input.value='';limit=pageSize;filter='all';filterKeys.forEach(el=>el.setAttribute('aria-pressed',String(el.dataset.filter==='all')));
      refresh();input?.focus();
    });
    refresh();
  });
})();
