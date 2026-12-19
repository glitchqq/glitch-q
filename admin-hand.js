/* ══ HAND DELIVERY (يداً بيد) ══
   The customer pays CASH in Tlemcen and gets the order in person, so nothing is e-mailed: no code, no «send» button.
   The owner reads the customer's PHONE NUMBER (large, tap-to-call / WhatsApp), agrees the place and the time, and the message with
   those details goes to that number (WhatsApp / SMS from his own phone: plain links, so no pop-up blocker and no SMS provider are involved).
   The arrangement is kept on the order (orders/{id}.hand) and, when the customer has an account, also shown in his notifications.
   «Delivered» marks the order done (points and invoice as usual) without any code. Every value that comes from a customer is written with esc()/textContent. */

/* a phone number as typed by the customer → international digits (Algeria = 213), and a readable local form */
function hdIntl(p){let d=String(p||'').replace(/\D/g,'');if(d.startsWith('00'))d=d.slice(2);if(d.startsWith('213'))return d.slice(0,15);if(d.startsWith('0'))return '213'+d.slice(1);return d?'213'+d:'';}
function hdLocal(p){const i=hdIntl(p),l=i.startsWith('213')?'0'+i.slice(3):i;return /^0\d{9}$/.test(l)?l.replace(/^(\d{4})(\d{2})(\d{2})(\d{2})$/,'$1 $2 $3 $4'):String(p||'').trim();}
function hdOk(p){return hdIntl(p).length>=11;}
function hdPhoneOf(o){return String((o&&(o.phone||o.receiveContact))||'');}
/* «Saturday 12 December · 17:00» */
function hdWhen(date,time){
  let d='';
  if(/^\d{4}-\d{2}-\d{2}$/.test(String(date||''))){try{d=new Date(date+'T12:00:00').toLocaleDateString('ar-DZ',{weekday:'long',day:'numeric',month:'long'});}catch(e){d=date;}}
  return [d,/^\d{1,2}:\d{2}$/.test(String(time||''))?time:''].filter(Boolean).join(' · ');
}
function hdMsg(o,place,date,time,note){
  const L=['مرحباً 👋 معك متجر Glitch Q.',`بخصوص طلبك: ${o.product||''} (${(Number(o.totalDZD)||0).toLocaleString('en-US')} دج).`,'',`📍 مكان التسليم: ${place||'—'}`,`🕒 الموعد: ${hdWhen(date,time)||'—'}`];
  if(note)L.push(`📝 ${note}`);
  L.push('','💵 الدفع نقداً عند الاستلام.','لتأكيد الموعد أو تغييره ردّ على هذه الرسالة. شكراً لثقتك بنا!');
  return L.join('\n');
}

/* the block shown inside the order card: number first, big and clear */
function hdBlock(o){
  const raw=hdPhoneOf(o),intl=hdIntl(raw),ok=hdOk(raw),h=o.hand||{};
  const plan=h.place?`<div class="ord-hand-plan"><i class="fa-solid fa-location-dot"></i><b>${san(h.place)}</b><span><i class="fa-regular fa-clock"></i> ${esc(hdWhen(h.date,h.time)||'—')}</span>${h.sentAt?'<span class="ord-sent"><i class="fa-solid fa-check"></i> أُرسلت الرسالة</span>':'<span class="ord-notsent">لم تُرسَل الرسالة بعد</span>'}</div>`
    :(o.status==='done'||o.status==='rejected'?'':'<div class="ord-hand-plan todo"><i class="fa-solid fa-circle-exclamation"></i> لم يُحدَّد مكان وموعد التسليم بعد — اضغط «ترتيب التسليم»</div>');
  return `<div class="ord-hand">
    <div class="ord-hand-tag"><i class="fa-solid fa-handshake"></i> تسليم يداً بيد · تلمسان · دفع نقدي (لا يُرسَل كود)</div>
    <div class="ord-phone"><i class="fa-solid fa-phone"></i><a class="ord-phone-num" dir="ltr" href="tel:+${esc(intl)}">${esc(hdLocal(raw))}</a></div>
    <div class="ord-hand-btns">
      ${ok?`<a class="btn btn-g btn-sm" href="tel:+${esc(intl)}"><i class="fa-solid fa-phone-volume"></i> اتصال</a><a class="btn btn-c btn-sm" href="https://wa.me/${esc(intl)}" target="_blank" rel="noopener"><i class="fa-brands fa-whatsapp"></i> واتساب</a>`:'<span class="badge badge-warn">الرقم غير صالح — تأكد منه</span>'}
      <button type="button" class="btn btn-o btn-sm" onclick="copyText('${jsq(hdLocal(raw))}')"><i class="fa-solid fa-copy"></i> نسخ الرقم</button>
    </div>${plan}</div>`;
}
/* the buttons that replace «send the code» */
function hdActions(o){
  const id=jsq(o.id),arr=`<button type="button" onclick="hdOpen('${id}')" class="btn btn-c btn-sm"><i class="fa-solid fa-location-dot"></i> ${o.hand&&o.hand.place?'تعديل / إعادة إرسال الترتيب':'ترتيب التسليم'}</button>`;
  const fin=`<button type="button" onclick="hdDeliver('${id}')" class="btn btn-g btn-sm"><i class="fa-solid fa-handshake"></i> تم التسليم واستلمتُ المبلغ</button>`;
  const rej=`<button type="button" onclick="setOrderStatus('${id}','rejected')" class="btn btn-r btn-sm"><i class="fa-solid fa-xmark"></i> رفض</button>`;
  if(o.status==='pending'||o.status==='processing')return arr+fin+rej;
  return '';
}

/* ── the arrangement window ── */
let hdCur=null;
const hdEl=i=>document.getElementById(i);
function hdTomorrow(){const d=new Date(Date.now()+86400000+3600000);return d.getUTCFullYear()+'-'+String(d.getUTCMonth()+1).padStart(2,'0')+'-'+String(d.getUTCDate()).padStart(2,'0');}
function hdOpen(id){
  const o=(typeof allOrders!=='undefined'?allOrders:[]).find(x=>x.id===id);if(!o)return;hdCur=o;const h=o.hand||{};
  hdEl('hmOrder').textContent=`${o.product||''} · ${(Number(o.totalDZD)||0).toLocaleString('en-US')} دج`;
  hdEl('hmPhone').textContent=hdLocal(hdPhoneOf(o));
  hdEl('hmPlace').value=h.place||'';hdEl('hmDate').value=h.date||hdTomorrow();hdEl('hmTime').value=h.time||'17:00';hdEl('hmNote').value=h.note||'';
  const m=hdEl('hmMsg');m.value=h.msg||'';if(h.msg)m.dataset.manual='1';else delete m.dataset.manual;
  const reg=!!(o.userId&&o.userId!=='guest');hdEl('hmNotifyRow').classList.toggle('hidden',!reg);hdEl('hmNotify').checked=reg;
  hdEl('hmStatus').textContent='';
  hdRefresh();hdEl('handModal').classList.remove('hidden');
}
function hdClose(){hdEl('handModal').classList.add('hidden');hdCur=null;}
function hdVals(){return{place:hdEl('hmPlace').value.trim().slice(0,120),date:hdEl('hmDate').value,time:hdEl('hmTime').value,note:hdEl('hmNote').value.trim().slice(0,150)};}
/* the message is written from the fields until the owner edits it by hand («↻» writes it again) */
function hdRefresh(force){
  if(!hdCur)return;const v=hdVals(),m=hdEl('hmMsg');
  if(force)delete m.dataset.manual;
  if(!m.dataset.manual)m.value=hdMsg(hdCur,v.place,v.date,v.time,v.note);
  const intl=hdIntl(hdPhoneOf(hdCur)),txt=encodeURIComponent(m.value);
  hdEl('hmWa').href=`https://wa.me/${intl}?text=${txt}`;
  hdEl('hmSms').href=`sms:+${intl}?&body=${txt}`;
}
/* saves the arrangement on the order (and in the customer's account). `via`: 'wa' | 'sms' | 'copy' | '' (save only). Returns true when saved. */
async function hdSave(via){
  const o=hdCur;if(!o)return false;const v=hdVals(),msg=hdEl('hmMsg').value.slice(0,900);
  if(!v.place){hdEl('hmStatus').textContent='اكتب مكان التسليم أولاً.';hdEl('hmPlace').focus();return false;}
  const prev=o.hand||{},changed=prev.place!==v.place||prev.date!==v.date||prev.time!==v.time||prev.note!==v.note;
  const hand={place:v.place,date:v.date||'',time:v.time||'',note:v.note,msg,at:Date.now(),via:via||prev.via||'',sentAt:via?Date.now():(prev.sentAt||0)};
  const upd={hand};if(o.status==='pending')upd.status='processing';
  try{
    await db.collection('orders').doc(o.id).update(upd);
    if(hdEl('hmNotify').checked&&o.userId&&o.userId!=='guest'&&(changed||!prev.place)){
      try{await db.collection('users').doc(o.userId).update({notifications:firebase.firestore.FieldValue.arrayUnion({title:'📍 مكان وموعد تسليم طلبك يداً بيد',msg:`${o.product||''}\nالمكان: ${v.place}\nالموعد: ${hdWhen(v.date,v.time)||'—'}${v.note?'\n'+v.note:''}`,date:new Date().toLocaleDateString('ar'),read:false})});}catch(e){aToast('حُفظ الترتيب لكن تعذّر إشعار حسابه: '+errCode(e),'warn');}
    }
    allOrders=allOrders.map(x=>x.id===o.id?{...x,...upd}:x);hdCur=allOrders.find(x=>x.id===o.id)||hdCur;
    renderOrders();
    return true;
  }catch(e){hdEl('hmStatus').textContent='تعذّر الحفظ: '+errCode(e);return false;}
}
/* the WhatsApp / SMS links: validated first (no place → no navigation), saved in the background while the link opens */
function hdGo(via,ev){
  const v=hdVals();
  if(!v.place){ev.preventDefault();hdEl('hmStatus').textContent='اكتب مكان التسليم أولاً.';hdEl('hmPlace').focus();return false;}
  if(!hdOk(hdPhoneOf(hdCur))){ev.preventDefault();hdEl('hmStatus').textContent='رقم الزبون غير صالح.';return false;}
  hdRefresh();hdSave(via).then(ok=>{if(ok)aToast('حُفظ الترتيب — أرسل الرسالة من تطبيق '+(via==='wa'?'واتساب':'الرسائل'),'ok');});
  return true;
}
async function hdSaveOnly(){const ok=await hdSave('');if(ok){aToast('تم حفظ الترتيب','ok');hdClose();}}
async function hdCopy(){hdRefresh();const ok=await hdSave('copy');if(ok){try{await navigator.clipboard.writeText(hdEl('hmMsg').value);}catch(e){}aToast('نُسخت الرسالة وحُفظ الترتيب','ok');}}

/* ── delivered ── */
async function hdDeliver(id){
  const o=allOrders.find(x=>x.id===id);if(!o)return;
  if(typeof preEarlyOk==='function'&&!preEarlyOk(id))return;
  if(!confirm(`هل سلّمتَ الطلب للزبون واستلمتَ ${(Number(o.totalDZD)||0).toLocaleString('en-US')} دج نقداً؟\n\nسيصير الطلب «مكتملاً»، وتُمنح نقاطه وتُنشأ فاتورته في حساب الزبون. لا يُرسَل أي كود.`))return;
  try{
    const gate=await frGate(id,true);if(!gate.ok)return;
    const notif={title:`تم تسليم طلبك يداً بيد — ${o.product||''} 🧾 فاتورتك متوفرة في حسابك`,msg:'شكراً لثقتك بـ Glitch Q!',date:new Date().toLocaleDateString('ar'),read:false,inv:id};
    await completeOrder(id,notif,{release:gate.release,noCode:true});
    if(gate.release&&typeof frResolveFor==='function')frResolveFor(id);
    allOrders=allOrders.map(x=>x.id===id?{...x,status:'done'}:x);renderOrders();
    adminNotify(`✅ تم التسليم يداً بيد!\n🆔 ${id}\n🎮 ${o.product||''}\n💰 ${(Number(o.totalDZD)||0).toLocaleString('en-US')} دج\n📞 ${hdLocal(hdPhoneOf(o))}`);
    aToast('تم تسجيل التسليم يداً بيد','ok');if(typeof loadDashboard==='function')await loadDashboard();
  }catch(e){aToast('خطأ: '+e.message,'err');}
}
