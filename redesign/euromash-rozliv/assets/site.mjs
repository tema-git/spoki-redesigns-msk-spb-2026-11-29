const one=(s,root=document)=>root.querySelector(s);
const many=(s,root=document)=>Array.from(root.querySelectorAll(s));
const menuButton=one('.menu-button'),menu=one('#mobile-nav');
function closeMenu(focus=false){
  menu.hidden=true;menuButton.setAttribute('aria-expanded','false');menuButton.setAttribute('aria-label','Открыть меню');
  if(focus)menuButton.focus();
}
menuButton.addEventListener('click',()=>{
  if(!menu.hidden){closeMenu();return;}
  menu.hidden=false;menuButton.setAttribute('aria-expanded','true');menuButton.setAttribute('aria-label','Закрыть меню');
});
menu.addEventListener('click',e=>{if(e.target.closest('a'))closeMenu();});
document.addEventListener('pointerdown',e=>{if(!menu.hidden&&!e.target.closest('.mast'))closeMenu();});
document.addEventListener('focusin',e=>{if(!menu.hidden&&!e.target.closest('.mast'))closeMenu();});
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&!menu.hidden)closeMenu(true);});
matchMedia('(min-width:1001px)').addEventListener('change',e=>{if(e.matches)closeMenu();});

const fine=matchMedia('(hover:hover) and (pointer:fine) and (prefers-reduced-motion:no-preference)');
let active=null,pending=0,pointer=null;
function clearReact(){if(active){for(const k of ['--tilt-x','--tilt-y','--light-line','--mx','--my'])active.style.removeProperty(k);active=null;}}
function updateReact(){
  pending=0;if(!pointer||!fine.matches)return;
  const {target,clientX,clientY}=pointer;
  const el=target.closest('.magnet,[data-react]');
  if(el!==active){clearReact();active=el;}
  if(!el)return;
  const r=el.getBoundingClientRect(),x=Math.max(-1,Math.min(1,(clientX-r.left)/Math.max(r.width,1)*2-1)),y=Math.max(-1,Math.min(1,(clientY-r.top)/Math.max(r.height,1)*2-1));
  if(el.classList.contains('magnet')){el.style.setProperty('--mx',(x*3)+'px');el.style.setProperty('--my',(y*2)+'px');}
  else{el.style.setProperty('--tilt-x',(x*5)+'deg');el.style.setProperty('--tilt-y',(-y*4)+'deg');el.style.setProperty('--light-line',String(.42+(x+1)*.29));}
}
document.addEventListener('pointermove',e=>{if(!fine.matches||e.pointerType==='touch')return;pointer=e;if(!pending)pending=requestAnimationFrame(updateReact);},{passive:true});
document.addEventListener('pointerout',e=>{if(!e.relatedTarget){pointer=null;clearReact();}},{passive:true});
fine.addEventListener('change',clearReact);

const viewer=one('.viewer');
if(viewer){
  const image=one('.viewer-image img',viewer),caption=one('#viewer-caption',viewer);
  const prev=one('[data-prev]',viewer),next=one('[data-next]',viewer),original=one('[data-original-link]',viewer);
  let photos=[],index=0,opener=null;
  function showAt(n){
    index=Math.max(0,Math.min(photos.length-1,n));
    const a=photos[index];
    image.src=a.href;image.alt=a.dataset.caption;caption.textContent=a.dataset.caption;
    original.href=a.dataset.original;prev.disabled=index===0;next.disabled=index===photos.length-1;
    prev.hidden=next.hidden=photos.length<2;
  }
  document.addEventListener('click',e=>{
    const a=e.target.closest('[data-photo]');
    if(!a||e.button!==0||e.ctrlKey||e.metaKey||e.shiftKey||e.altKey||!viewer.showModal)return;
    e.preventDefault();opener=a;
    photos=document.querySelector('.detail-main')?many('[data-photo]'):many('[data-photo]',a.closest('[data-gallery]'));
    showAt(photos.indexOf(a));viewer.showModal();one('.viewer-close',viewer).focus({preventScroll:true});
  });
  prev.addEventListener('click',()=>showAt(index-1));next.addEventListener('click',()=>showAt(index+1));
  one('.viewer-close',viewer).addEventListener('click',()=>viewer.close());
  viewer.addEventListener('keydown',e=>{
    if(e.key==='ArrowLeft'){e.preventDefault();showAt(index-1);}
    if(e.key==='ArrowRight'){e.preventDefault();showAt(index+1);}
  });
  viewer.addEventListener('click',e=>{if(e.target===viewer){const b=viewer.getBoundingClientRect();if(e.clientX<b.left||e.clientX>b.right||e.clientY<b.top||e.clientY>b.bottom)viewer.close();}});
  viewer.addEventListener('close',()=>{if(opener)opener.focus({preventScroll:true});});
}
