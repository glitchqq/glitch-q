/* ══ SAVE FEEDBACK ══
   Saving used to be silent: a small toast at the bottom that is easy to miss, and a form that empties at once, so the owner could not tell whether anything was saved.
   Now every «save» button gives an unmistakable answer, in the same place the finger just touched:
   · while saving: the button shows a spinner (products and sections);
   · saved: the button turns green with an animated ✓, a card with a drawn ✓ and the message appears in the middle of the screen, and the saved item flashes in its list;
   · failed: the button shakes red and the same card shows ✕ with the reason.
   It hooks the panel's single message function (aToast), so every existing save button gets it without touching its code. Everything shown is plain text. */
(function(){
  let last=null,lastAt=0,busyT=0;
  const calm=window.matchMedia&&matchMedia('(prefers-reduced-motion: reduce)').matches;
  const isSave=b=>!!b&&b.tagName==='BUTTON'&&(/save/i.test(b.getAttribute('onclick')||'')||/^(pfSaveBtn|catSaveBtn)$/.test(b.id)||!!b.querySelector('.fa-floppy-disk,.fa-save'));
  document.addEventListener('click',e=>{const b=e.target&&e.target.closest?e.target.closest('button'):null;if(isSave(b)){last=b;lastAt=Date.now();}},true);

  let card=null,cardT=0;
  function showCard(msg,ok){
    if(!card){
      card=document.createElement('div');card.id='saveFxCard';card.setAttribute('role','status');card.setAttribute('aria-live','polite');
      card.innerHTML='<svg viewBox="0 0 52 52" aria-hidden="true"><circle class="sfx-c" cx="26" cy="26" r="24"/><path class="sfx-ok" d="M14 27l8 8 16-17"/><path class="sfx-no" d="M17 17l18 18M35 17L17 35"/></svg><div class="sfx-t"></div>';
      document.body.appendChild(card);
    }
    card.className=ok?'ok':'err';card.querySelector('.sfx-t').textContent=String(msg||'').slice(0,160);
    void card.offsetWidth;card.classList.add('show');
    clearTimeout(cardT);cardT=setTimeout(()=>card.classList.remove('show'),ok?1500:2600);
  }
  function btnFx(b,ok){
    if(!b||!b.isConnected)return;
    b.classList.remove('fx-busy','fx-ok','fx-err');void b.offsetWidth;b.classList.add(ok?'fx-ok':'fx-err');
    setTimeout(()=>b.classList.remove('fx-ok','fx-err'),ok?1800:900);
  }
  /* a message from the panel: if a save button was just pressed, this message is the answer to it */
  function onToast(msg,kind){
    const k=kind==='err'?'err':kind==='ok'?'ok':'';
    if(!k){return;}
    const b=last;
    if(!b||Date.now()-lastAt>9000)return;
    last=null;clearTimeout(busyT);
    btnFx(b,k==='ok');showCard(String(msg||'').replace(EMOJI_RE,'').trim()||(k==='ok'?'تم الحفظ':'تعذّر الحفظ'),k==='ok');
  }
  const orig=window.aToast;
  if(typeof orig==='function')window.aToast=function(msg,kind){const r=orig.apply(this,arguments);try{onToast(msg,kind);}catch(e){}return r;};

  /* spinner on the button until the answer arrives (never longer than 15 s) */
  window.saveBusy=function(id){const b=document.getElementById(id);if(!b)return;last=b;lastAt=Date.now();b.classList.remove('fx-ok','fx-err');b.classList.add('fx-busy');clearTimeout(busyT);busyT=setTimeout(()=>b.classList.remove('fx-busy'),15000);};
  /* the saved item in its list: scroll to it and flash it twice */
  window.flashItem=function(listId,attr,val){
    const l=document.getElementById(listId);if(!l)return;
    const c=[...l.children].find(x=>x.dataset&&x.dataset[attr]===String(val));if(!c)return;
    try{c.scrollIntoView({behavior:calm?'auto':'smooth',block:'center'});}catch(e){c.scrollIntoView();}
    c.classList.remove('fx-flash');void c.offsetWidth;c.classList.add('fx-flash');setTimeout(()=>c.classList.remove('fx-flash'),3200);
  };
})();
