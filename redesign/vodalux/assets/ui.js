(() => {
  'use strict';
  const root = document.body.dataset.root || '';
  const toggle=document.querySelector('.nav-toggle'), menu=document.querySelector('#mini-nav');
  function closeMenu(restore=false){if(menu.hidden)return;menu.hidden=true;toggle.setAttribute('aria-expanded','false');toggle.setAttribute('aria-label','Открыть меню');if(restore)toggle.focus();}
  toggle.addEventListener('click',()=>{if(!menu.hidden){closeMenu();return;}menu.hidden=false;toggle.setAttribute('aria-expanded','true');toggle.setAttribute('aria-label','Закрыть меню');});
  menu.addEventListener('click',e=>{if(e.target.closest('a'))closeMenu();});
  document.addEventListener('click',e=>{if(!e.target.closest('.site-head'))closeMenu();});
  document.addEventListener('keydown',e=>{if(e.key==='Escape')closeMenu(true);});
  matchMedia('(min-width:921px)').addEventListener('change',e=>{if(e.matches)closeMenu();});
  const allow=matchMedia('(hover:hover) and (pointer:fine) and (prefers-reduced-motion:no-preference)');
  const contact=document.querySelector('.contact-btn');
  contact.addEventListener('pointermove',e=>{if(!allow.matches)return;const r=contact.getBoundingClientRect();contact.style.setProperty('--mx',((e.clientX-r.left)/r.width-.5)*6+'px');contact.style.setProperty('--my',((e.clientY-r.top)/r.height-.5)*4+'px');});
  contact.addEventListener('pointerleave',()=>{contact.style.removeProperty('--mx');contact.style.removeProperty('--my');});
  let hot=null, clientX=0, clientY=0, raf=0;
  document.addEventListener('pointermove',e=>{
    if(!allow.matches)return;const el=e.target.closest('[data-react],.service-row');if(!el)return;
    hot=el;clientX=e.clientX;clientY=e.clientY;
    if(!raf)raf=requestAnimationFrame(()=>{raf=0;const r=hot.getBoundingClientRect();hot.style.setProperty('--light-x',(100*(clientX-r.left)/r.width).toFixed(1)+'%');hot.style.setProperty('--light-y',(100*(clientY-r.top)/r.height).toFixed(1)+'%');});
  },{passive:true});
  let dialog,previousPhoto;
  function makeDialog(){
    dialog=document.createElement('dialog');dialog.className='photo-dialog';dialog.setAttribute('aria-label','Просмотр фотографии');
    dialog.innerHTML='<img class="dialog-photo" alt=""><div class="dialog-tools"><a class="original-photo" target="_blank" rel="noopener">Оригинал VODALUX</a><button type="button" class="close-photo">Закрыть <svg class="icon" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><path d="m5 5 14 14M19 5 5 19"/></svg></button></div>';
    document.body.append(dialog);dialog.querySelector('button').addEventListener('click',()=>dialog.close());
    dialog.addEventListener('click',e=>{if(e.target===dialog)dialog.close();});
    dialog.addEventListener('close',()=>{if(previousPhoto?.isConnected)previousPhoto.focus({preventScroll:true});});
  }
  document.addEventListener('click',e=>{
    const a=e.target.closest('a[data-photo]');if(!a||e.ctrlKey||e.metaKey||e.shiftKey||e.altKey||!window.HTMLDialogElement)return;
    e.preventDefault();if(!dialog)makeDialog();const from=a.querySelector('img'),image=dialog.querySelector('img');if(!from)return;
    previousPhoto=a;image.src=from.currentSrc||from.src;image.alt=from.alt;dialog.querySelector('a').href=a.href;dialog.showModal();dialog.querySelector('button').focus();
  });
  if(document.querySelector('[data-archive]'))import(new URL('archive.mjs?v=1',document.currentScript.src)).then(m=>m.startArchive(root));
})();

