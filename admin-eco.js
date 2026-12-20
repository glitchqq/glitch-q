/* Glitch Q — owner's panel: profit & points ("الأرباح والنقاط") and the price-list import.
   Loaded after admin.js (shares its globals: db, allProds, esc, aToast …) and econ.js (GQEcon).
   Nothing here writes anything until the owner presses a button. */

/* ══ shared state ══ */
let ECON=null;                       /* normalised settings/economics (owner-only document) */
let ecoOrders=[];                    /* profit ledger rows (order_econ) */
const ECO_RATES=(typeof PF_RATES!=='undefined')?PF_RATES:{EUR:220,USD:200,SAR:55,AED:56};
const dzd=n=>Math.round(Number(n)||0).toLocaleString('en-US');

async function ensureEcon(force){
  if(ECON&&!force)return ECON;
  try{const d=await db.collection('settings').doc('economics').get();ECON=GQEcon.normEcon(d.exists?d.data():null);}
  catch(e){ECON=GQEcon.normEcon(null);ECON._failed=true;}
  return ECON;
}
async function ensureProds(){
  if(allProds&&allProds.length)return allProds;
  try{const d=await db.collection('settings').doc('products').get();allProds=d.exists?d.data().products||[]:[];}catch(e){}
  return allProds;
}

/* ══ PRICE LIST FROM THE POSTER (PlayStation Store cards, France) ══
   The poster shows 12 cards but only 7 different values (two card designs repeat the same prices). */
const PRICE_LIST=[{val:5,dzd:1600},{val:15,dzd:4500},{val:20,dzd:6200},{val:25,dzd:7800},{val:40,dzd:11900},{val:50,dzd:14900},{val:60,dzd:17500}];
const PRICE_REGION='France 🇫🇷';
function impMatch(val){return (allProds||[]).find(p=>p&&p.cur==='EUR'&&Number(p.val)===val&&/france|فرنسا|🇫🇷/i.test(String(p.sub||'')));}
function impId(val){let id=slugId(['ps',val,'eur','france'].join('-')),n=2,u=id;while((allProds||[]).some(p=>p.id===u))u=id+'-'+(n++);return u;}
async function loadImport(){
  await ensureProds();
  try{if(!allCats.length)allCats=(await readCats()).cats.slice().sort((a,b)=>(a.order||0)-(b.order||0));}catch(e){}
  const sel=document.getElementById('impCat');if(!sel)return;
  const keep=sel.value,ib=document.getElementById('impBtn');
  sel.innerHTML=allCats.length?allCats.map(c=>`<option value="${esc(c.id)}">${esc(c.name||c.id)}</option>`).join(''):'<option value="">لا توجد أقسام — أضف قسماً أولاً</option>';
  sel.value=keep&&allCats.some(c=>c.id===keep)?keep:(allCats.find(c=>c.id==='psstore')||allCats[0]||{}).id||'';
  if(ib)ib.disabled=!allCats.length;
  const rows=document.getElementById('impRows');if(!rows)return;
  rows.innerHTML=PRICE_LIST.map(it=>{
    const m=impMatch(it.val);
    let st,chk='checked',extra='';
    if(!m){st='<span class="badge badge-done">جديد</span>';}
    else if(Number(m.priceDZD)===it.dzd){st='<span class="badge badge-info">موجود بنفس السعر</span>';chk='disabled';}
    else{st=`<span class="badge badge-warn">موجود بسعر ${esc(dzd(m.priceDZD||0))} دج</span>`;chk='';extra=' <small style="color:var(--mid)">حدّد لتحديث السعر فقط</small>';}
    return `<label class="adm-card" style="display:flex;align-items:center;gap:12px;cursor:pointer"><input type="checkbox" class="imp-chk" data-val="${it.val}" ${chk}><b style="min-width:70px">${it.val}€</b><span style="flex:1">${esc(dzd(it.dzd))} دج ${extra}</span>${st}</label>`;
  }).join('');
}
async function importPriceList(){
  const btn=document.getElementById('impBtn'),msg=document.getElementById('impMsg');
  const picked=[...document.querySelectorAll('.imp-chk:checked')].map(c=>Number(c.dataset.val));
  if(!picked.length){aToast('لا يوجد ما يُستورد','warn');return;}
  const cat=document.getElementById('impCat').value;if(!cat){aToast('اختر القسم','err');return;}
  if(!RL.ok('import',3,60000)){aToast('انتظر قليلاً','warn');return;}
  btn.disabled=true;
  try{
    const d=await db.collection('settings').doc('products').get();const prods=d.exists?(d.data().products||[]):[];
    allProds=prods;let added=0,updated=0;
    picked.forEach(val=>{
      const it=PRICE_LIST.find(x=>x.val===val);if(!it)return;
      const m=impMatch(val);
      if(m){const i=prods.findIndex(p=>p.id===m.id);if(i>=0&&Number(prods[i].priceDZD)!==it.dzd){prods[i]={...prods[i],priceDZD:it.dzd};updated++;}}
      else{prods.push({id:impId(val),cat,name:'PS Store Card',sub:PRICE_REGION,val,cur:'EUR',sym:'€',img:'ps',badge:'',priceDZD:it.dzd,imgUrl:null,desc:'',descEn:'',stock:true,kind:'card'});allProds=prods;added++;}
    });
    if(!added&&!updated){aToast('لا تغيير','info');return;}
    await db.collection('settings').doc('products').set({products:prods});
    allProds=prods;renderProds();loadImport();
    msg.textContent=`أُضيف ${added} · حُدّث ${updated}`;aToast(`تم: أُضيف ${added} وحُدّث ${updated}`,'ok');
  }catch(e){aToast('خطأ: '+e.message,'err');}
  finally{btn.disabled=false;}
}

/* ══ ECONOMY TAB ══ */
let ecoCosts={},ecoRewards=[];
function ecoVal(id){return document.getElementById(id).value;}
function ecoRaw(){
  const costs={};document.querySelectorAll('.eco-cost').forEach(i=>{const v=Math.floor(Number(i.value));if(v>0)costs[i.dataset.id]=v;});
  const rewards=[...document.querySelectorAll('.eco-rw')].map(r=>({id:r.dataset.id,name:r.querySelector('.rw-n').value,nameEn:r.querySelector('.rw-e').value,priceDZD:r.querySelector('.rw-p').value,prodId:r.querySelector('.rw-l').value}));
  return {marginPct:ecoVal('ecMargin'),earnPct:ecoVal('ecEarn'),refPct:ecoVal('ecRef'),refMaxPts:ecoVal('ecRefMax'),refMinOrderDZD:ecoVal('ecRefMin'),ptDZD:ecoVal('ecPt'),expiryMonths:ecoVal('ecExpiry'),checkinPts:ecoVal('ecCheckin'),weekBonusPts:ecoVal('ecWeek'),wheelPts:ecoVal('ecWheel'),costs,rewards};
}
function ecoFill(e){
  document.getElementById('ecEarn').value=e.earnPct;document.getElementById('ecRef').value=e.refPct;document.getElementById('ecRefMax').value=e.refMaxPts;
  document.getElementById('ecRefMin').value=e.refMinOrderDZD;document.getElementById('ecMargin').value=e.marginPct;document.getElementById('ecPt').value=e.ptDZD;
  document.getElementById('ecExpiry').value=e.expiryMonths;
  document.getElementById('ecCheckin').value=e.checkinPts;document.getElementById('ecWeek').value=e.weekBonusPts;document.getElementById('ecWheel').value=e.wheelPts;
}
function prodLabel(p){return `${p.name||p.id} ${p.cur==='month'?p.val+' شهر':p.cur==='copy'?'':(p.val||'')+(p.sym||'')} ${p.sub?'· '+p.sub:''}`.trim();}
function ecoRenderCosts(){
  const e=GQEcon.normEcon(ecoRaw()),box=document.getElementById('ecoCosts');if(!box)return;
  const rows=GQEcon.simulate(allProds,e,ECO_RATES);
  if(!rows.length){box.innerHTML='<div class="empty-state"><p>لا توجد منتجات بعد.</p></div>';return;}
  box.innerHTML='<div class="eco-row eco-h"><span>المنتج</span><span>سعر البيع</span><span>تكلفتك</span><span>ربحك</span><span>الهامش</span><span>نقاط المشتري</span><span>نقاط الداعي</span></div>'+rows.map(r=>{
    const p=allProds.find(x=>x.id===r.id)||{};
    const bad=r.profit<=0;
    return `<div class="eco-row${bad?' bad':''}"><span class="eco-n">${esc(prodLabel(p))}</span><span>${dzd(r.price)}</span><span><input type="number" class="adm-inp eco-cost" data-id="${esc(r.id)}" min="0" placeholder="~${dzd(r.cost)}" value="${e.costs[r.id]||''}" oninput="ecoDirty()"></span><span class="${bad?'neg':'pos'}">${dzd(r.profit)}${r.known?'':' ~'}</span><span>${r.marginPct}%</span><span>${r.pts}</span><span>${r.refPts}</span></div>`;
  }).join('');
}
function ecoRewardRow(r){
  const opts='<option value="">— بلا ربط —</option>'+(allProds||[]).map(p=>`<option value="${esc(p.id)}"${p.id===r.prodId?' selected':''}>${esc(prodLabel(p))}</option>`).join('');
  return `<div class="adm-card eco-rw" data-id="${esc(r.id)}"><div class="form-row"><div style="flex:2"><label class="form-label">الاسم (عربي)</label><input class="adm-inp rw-n" value="${esc(r.name)}" oninput="ecoDirty()"></div><div style="flex:2"><label class="form-label">الاسم (إنجليزي)</label><input class="adm-inp rw-e" value="${esc(r.nameEn)}" oninput="ecoDirty()"></div></div><div class="form-row"><div style="flex:1"><label class="form-label">سعر المكافأة للعميل (دج)</label><input type="number" class="adm-inp rw-p" min="1" value="${esc(r.priceDZD)}" oninput="ecoDirty()"></div><div style="flex:2"><label class="form-label">منتج مرتبط (للتحقق من التكلفة)</label><select class="adm-sel rw-l" onchange="ecoDirty()">${opts}</select></div><div style="flex:1"><label class="form-label">تساوي</label><div class="rw-pts" style="padding:10px 0;font-weight:700"></div></div></div><button class="btn btn-r btn-sm" onclick="ecoDelReward(this)"><i class="fa-solid fa-trash"></i> حذف المكافأة</button></div>`;
}
function ecoRenderRewards(list){document.getElementById('ecoRewards').innerHTML=list.map(ecoRewardRow).join('');ecoRewardPts();}
function ecoRewardPts(){
  const pt=Math.max(1,Math.floor(Number(ecoVal('ecPt')))||10);
  document.querySelectorAll('.eco-rw').forEach(r=>{const v=Math.floor(Number(r.querySelector('.rw-p').value))||0;r.querySelector('.rw-pts').textContent=v>0?`${Math.ceil(v/pt).toLocaleString('en-US')} نقطة`:'—';});
}
function ecoAddReward(){
  const list=[...document.querySelectorAll('.eco-rw')].map(r=>({id:r.dataset.id,name:r.querySelector('.rw-n').value,nameEn:r.querySelector('.rw-e').value,priceDZD:r.querySelector('.rw-p').value,prodId:r.querySelector('.rw-l').value}));
  if(list.length>=12){aToast('الحد 12 مكافأة','warn');return;}
  let n=1;while(list.some(x=>x.id==='r'+n))n++;
  list.push({id:'r'+n,name:'مكافأة جديدة',nameEn:'New reward',priceDZD:1600,prodId:''});ecoRenderRewards(list);ecoDirty();
}
function ecoDelReward(btn){btn.closest('.eco-rw').remove();ecoDirty();}
function ecoDirty(){
  const e=GQEcon.normEcon(ecoRaw());
  ecoRewardPts();
  /* only the computed columns refresh while typing: the inputs keep focus */
  const rows=GQEcon.simulate(allProds,e,ECO_RATES),box=document.getElementById('ecoCosts');
  if(box){box.querySelectorAll('.eco-row:not(.eco-h)').forEach((row,i)=>{const r=rows[i];if(!r)return;const c=row.children;c[1].textContent=dzd(r.price);c[3].textContent=dzd(r.profit)+(r.known?'':' ~');c[3].className=r.profit<=0?'neg':'pos';c[4].textContent=r.marginPct+'%';c[5].textContent=r.pts;c[6].textContent=r.refPts;row.classList.toggle('bad',r.profit<=0);});}
  ecoRenderAudit(e);ecoRenderFree(e);
  const m=document.getElementById('ecoMsg');if(m)m.textContent='تغييرات غير محفوظة';
}
/* What the daily missions can add up to — shown in plain numbers so the choice is made with open eyes (the points are free and locked behind real purchases). */
function ecoRenderFree(e){
  const box=document.getElementById('ecFree');if(!box)return;const f=GQEcon.freePts(e);
  box.innerHTML=`<i class="fa-solid fa-calculator" style="color:var(--cyan)"></i> أقصى ما يجمعه عميل لا يفوّت يوماً: <b>${f.perDay}</b> نقطة يومياً · <b>${f.perWeek}</b> أسبوعياً · <b>${f.perMonth}</b> شهرياً (≈ ${dzd(f.valueMonthDZD)} قيمة اسمية مقفلة).`+(f.cheapest&&f.daysToCheapest?` يحتاج نحو <b>${f.daysToCheapest}</b> يوماً من النقاط المجانية وحدها ليبلغ نقاط أرخص مكافأة (${f.cheapest}) — ولا يستطيع استبدالها إلا إذا غطّاها رصيده من أرباحك عليه.`:'');
}
function ecoRenderAudit(e){
  const list=GQEcon.audit(e,allProds,ECO_RATES);
  const ico={err:'fa-circle-xmark',warn:'fa-triangle-exclamation',info:'fa-circle-info'},col={err:'var(--red)',warn:'var(--gold)',info:'var(--mid)'};
  const box=document.getElementById('ecoAudit');
  const head=`<div class="adm-card" style="border-color:rgba(40,200,138,.4)"><i class="fa-solid fa-circle-check" style="color:var(--green)"></i> القاعدة المطبَّقة: المكافأة تُصرف بسعر بيعها لا بتكلفتها، والنقاط تُحسب من <b>الربح</b> فقط، فلا يمكن أن تخسر على عميل. تحتفظ بـ <b>${100-e.earnPct-e.refPct}%</b> على الأقل من ربح كل طلب قبل أي استبدال.</div>`;
  box.innerHTML=head+list.map(x=>`<div class="adm-card" style="border-color:${col[x.level]}"><i class="fa-solid ${ico[x.level]}" style="color:${col[x.level]}"></i> ${esc(x.msg)}</div>`).join('');
}

async function ecoProbeRules(){
  /* read-only, unauthenticated GET: 403 means the rules protect the document, 404/200 means anyone could read it */
  const base='https://firestore.googleapis.com/v1/projects/glitch-q/databases/(default)/documents/';
  const out=[];
  for(const [path,label] of [['settings/economics','وثيقة التكاليف والنقاط'],['users?pageSize=1&mask.fieldPaths=points','قائمة العملاء']]){
    try{const r=await fetch(base+path,{credentials:'omit'});out.push({label,open:r.status!==403&&r.status!==401,status:r.status});}
    catch(e){out.push({label,open:null,status:0});}
  }
  return out;
}

async function loadEconomy(){
  const [e]=await Promise.all([ensureEcon(true),ensureProds()]);
  ecoFill(e);ecoRenderCosts();ecoRenderRewards(e.rewards);ecoRenderAudit(e);ecoRenderFree(e);
  document.getElementById('ecoMsg').textContent='';
  ecoLoadLedger();ecoLoadClaims();ecoLoadPending();
  retLoad();
  ecoProbeRules().then(res=>{
    const bad=res.filter(x=>x.open===true);
    if(!bad.length)return;
    const box=document.getElementById('ecoAudit');
    box.insertAdjacentHTML('afterbegin',`<div class="adm-card" style="border-color:var(--red)"><i class="fa-solid fa-lock-open" style="color:var(--red)"></i> <b>قواعد Firestore الحالية تسمح لأي زائر بالقراءة:</b> ${bad.map(x=>esc(x.label)).join('، ')}. لا تُدخل أسعار التكلفة قبل نشر الملف المقترح <code>security/firestore.rules</code> (الخطوات في SECURITY.md)، وإلا يستطيع أي شخص قراءتها.</div>`);
  });
}

async function ecoLoadLedger(){
  try{
    const snap=await db.collection('order_econ').orderBy('ts','desc').limit(500).get();
    ecoOrders=snap.docs.map(d=>({id:d.id,...d.data()}));
  }catch(e){ecoOrders=[];}
  const cut=Date.now()-30*864e5;
  const rows=ecoOrders.filter(r=>(r.ts&&r.ts.seconds?r.ts.seconds*1000:0)>=cut);
  const rev=rows.reduce((s,r)=>s+(Number(r.revenue)||0),0),prof=rows.reduce((s,r)=>s+(Number(r.profit)||0),0);
  const set=(id,v)=>{const el=document.getElementById(id);if(el)el.textContent=v;};
  set('eco-profit30',rows.length?dzd(prof)+' دج':'—');
  set('eco-margin',rev>0?(Math.round(prof/rev*1000)/10)+'%':'—');
}
async function ecoLoadClaims(){
  const box=document.getElementById('ecoClaims');box.innerHTML=loading();
  try{
    const snap=await db.collection('reward_claims').where('status','==','pending').limit(50).get();
    const rows=snap.docs.map(d=>({id:d.id,...d.data()})).sort((a,b)=>String(a.date).localeCompare(String(b.date)));
    document.getElementById('eco-claims').textContent=rows.length;
    const b=document.getElementById('sbClaimBadge');if(b){b.textContent=rows.length;b.style.display=rows.length?'':'none';}
    box.innerHTML=rows.length?rows.map(c=>`<div class="adm-card"><div class="adm-card-title">${san(c.reward)} — ${esc(c.pts)} نقطة (≈ ${esc(dzd(c.worthDZD))} دج)</div><div class="adm-card-sub">${san(c.name)} · ${san(c.email)} · ${esc(String(c.date||'').slice(0,16).replace('T',' '))}</div><div class="adm-card-actions"><button class="btn btn-c btn-sm" onclick="ecoClaimDone('${esc(c.id)}')"><i class="fa-solid fa-check"></i> تم التسليم</button></div></div>`).join(''):'<div class="empty-state"><i class="fa-solid fa-gift"></i><p>لا توجد مكافآت معلّقة</p></div>';
  }catch(e){box.innerHTML=errState('تعذّر تحميل المكافآت');}
}
async function ecoClaimDone(id){
  if(!/^[A-Za-z0-9]{10,40}$/.test(id))return;
  try{await db.collection('reward_claims').doc(id).update({status:'done',doneAt:new Date().toISOString()});aToast('تم تسجيل التسليم','ok');ecoLoadClaims();}catch(e){aToast('خطأ: '+e.message,'err');}
}

async function ecoLiabilities(){
  const e=GQEcon.normEcon(ecoRaw());
  const m=document.getElementById('ecoMsg');m.textContent='جاري الحساب…';
  try{
    const snap=await db.collection('users').get();
    let pts=0,red=0,locked=0;
    snap.docs.forEach(d=>{const u=d.data(),p=Math.max(0,Math.floor(Number(u.points)||0)),r=GQEcon.redeemablePts(u,e);pts+=p;red+=r;locked+=p-r;});
    document.getElementById('eco-owed').textContent=`${red.toLocaleString('en-US')} نقطة`;
    m.textContent=`إجمالي النقاط ${pts.toLocaleString('en-US')} · قابلة للاستبدال ${red.toLocaleString('en-US')} (≈ ${dzd(red*e.ptDZD)} دج بسعر البيع) · مقفلة ${locked.toLocaleString('en-US')}`;
  }catch(err){m.textContent='تعذّر الحساب: '+err.message;}
}

async function ecoSave(){
  const e=GQEcon.normEcon(ecoRaw());
  const bad=GQEcon.audit(e,allProds,ECO_RATES).filter(x=>x.level==='err');
  if(bad.length){aToast('لا يمكن الحفظ: '+bad[0].msg,'err');return;}
  if(!e.rewards.length&&!confirm('لا توجد أي مكافأة. سيتوقف الاستبدال تماماً. متابعة؟'))return;
  if(!RL.ok('eco-save',6,60000)){aToast('انتظر قليلاً','warn');return;}
  const btn=document.getElementById('ecoSaveBtn');btn.disabled=true;
  try{
    await db.collection('settings').doc('economics').set(e);ECON=e;
    document.getElementById('ecoMsg').textContent='تم الحفظ';aToast('تم حفظ قواعد الأرباح والنقاط','ok');
    ecoFill(e);ecoRenderCosts();ecoRenderRewards(e.rewards);ecoRenderAudit(e);ecoRenderFree(e);
  }catch(err){aToast('خطأ: '+err.message,'err');}
  finally{btn.disabled=false;}
}

/* ══ SMART INSIGHTS (dashboard) ══ everything is computed from data the dashboard has already loaded, plus two small owner-only reads */
async function renderInsights(orders,users){
  const box=document.getElementById('insights');if(!box)return;
  const e=await ensureEcon();await ensureProds();
  const items=[];
  const add=(level,icon,html,tab)=>items.push(`<button class="ins-it ${level}" ${tab?`onclick="switchTab('${tab}')"`:''}><i class="fa-solid ${icon}"></i><span>${html}</span></button>`);
  const now=Date.now(),secOf=o=>(o.ts&&o.ts.seconds)?o.ts.seconds*1000:0;
  const slow=orders.filter(o=>o.status==='pending'&&secOf(o)&&now-secOf(o)>30*60000);
  if(slow.length)add('err','fa-hourglass-half',`<b>${slow.length}</b> طلب ينتظر أكثر من 30 دقيقة — الزبون ينتظر الكود`,'orders');
  else add('ok','fa-circle-check','لا طلبات متأخرة: كل الطلبات المعلّقة أقل من 30 دقيقة','orders');
  /* sales of the last 30 days: best seller, and a best seller that is marked out of stock */
  const cut=now-30*864e5,sold={};
  orders.filter(o=>o.status==='done'&&secOf(o)>=cut).forEach(o=>(o.items||[]).forEach(it=>{sold[it.id]=(sold[it.id]||0)+(Number(it.qty)||1);}));
  const top=Object.entries(sold).sort((a,b)=>b[1]-a[1]);
  if(top.length){
    const p=(allProds||[]).find(x=>x.id===top[0][0]);
    if(p)add('ok','fa-fire',`الأكثر مبيعاً (30 يوماً): <b>${esc(prodLabel(p))}</b> — ${top[0][1]} قطعة`,'products');
    const oos=top.slice(0,5).map(([id,n])=>({p:(allProds||[]).find(x=>x.id===id),n})).filter(x=>x.p&&x.p.stock===false&&x.n>=2);
    if(oos.length)add('warn','fa-box-open',`منتج مطلوب لكنه موقوف: <b>${esc(prodLabel(oos[0].p))}</b> (${oos[0].n} طلبات) — أعده للبيع؟`,'products');
  }
  /* economics */
  const noCost=(allProds||[]).filter(p=>!e.costs[p.id]).length;
  if(noCost)add('warn','fa-tags',`<b>${noCost}</b> منتج بلا سعر تكلفة: أرباحك ونقاط الزبائن تقديرية بهامش ${e.marginPct}%`,'economy');
  else if((allProds||[]).length)add('ok','fa-tags','كل المنتجات لها سعر تكلفة: النقاط مبنية على أرباحك الفعلية','economy');
  const low=GQEcon.simulate(allProds,e,ECO_RATES).filter(r=>r.profit<=0);
  if(low.length)add('err','fa-arrow-trend-down',`<b>${low.length}</b> منتج يُباع بلا ربح أو بخسارة (مثل «${esc(low[0].name)}»)`,'economy');
  const red=users.reduce((s,u)=>s+GQEcon.redeemablePts(u,e),0),pts=users.reduce((s,u)=>s+Math.max(0,Math.floor(Number(u.points)||0)),0);
  add('ok','fa-coins',`نقاط الزبائن: <b>${pts.toLocaleString('en-US')}</b> — القابل للاستبدال فعلاً <b>${red.toLocaleString('en-US')}</b> (≈ ${dzd(red*e.ptDZD)} دج) والباقي مقفل حتى يشتروا`,'economy');
  box.innerHTML=items.join('');
  /* async extras: profit ledger, waiting rewards, database privacy */
  try{
    const snap=await db.collection('order_econ').orderBy('ts','desc').limit(500).get(),rows=snap.docs.map(d=>d.data()).filter(r=>secOf(r)>=cut);
    if(rows.length){const rev=rows.reduce((s,r)=>s+(Number(r.revenue)||0),0),pr=rows.reduce((s,r)=>s+(Number(r.profit)||0),0);
      box.insertAdjacentHTML('afterbegin',`<button class="ins-it ${pr>0?'ok':'err'}" onclick="switchTab('economy')"><i class="fa-solid fa-sack-dollar"></i><span>ربحك آخر 30 يوماً: <b>${dzd(pr)} دج</b> من ${dzd(rev)} دج (هامش ${rev>0?Math.round(pr/rev*1000)/10:0}%)</span></button>`);}
  }catch(_){}
  try{
    const c=await db.collection('reward_claims').where('status','==','pending').limit(50).get();
    const b=document.getElementById('sbClaimBadge');if(b){b.textContent=c.size;b.style.display=c.size?'':'none';}
    try{attnSet('claims',c.size);}catch(_){}
    if(c.size)box.insertAdjacentHTML('afterbegin',`<button class="ins-it warn" onclick="switchTab('economy','review')"><i class="fa-solid fa-gift"></i><span><b>${c.size}</b> مكافأة استبدلها زبائن وتنتظر التسليم</span></button>`);
  }catch(_){}
  ecoProbeRules().then(res=>{const bad=res.filter(x=>x.open===true);if(bad.length)box.insertAdjacentHTML('afterbegin',`<button class="ins-it err" onclick="switchTab('economy','review')"><i class="fa-solid fa-lock-open"></i><span><b>قاعدة البيانات مفتوحة للقراءة العامة:</b> ${bad.map(x=>esc(x.label)).join('، ')} — انشر قواعد Firestore المقترحة (SECURITY.md)</span></button>`);});
}

/* hook into the tab router of admin.js without editing its switch: run after it */
(function(){
  const base=window.switchTab;
  if(typeof base!=='function')return;
  window.switchTab=function(name){
    base.apply(this,arguments);
    if(name==='economy')loadEconomy();
    if(name==='products')loadImport();
  };
  if(typeof TAB_TITLES==='object')TAB_TITLES.economy='الأرباح والنقاط';
})();

/* ══ LAUNCH RESET ("إطلاق جديد") ══
   One-time tool the OWNER runs from this panel: zero every account's points and counters and delete all orders, so the store
   starts clean. Nothing is written until: (1) a read-only scan has been shown, (2) a JSON backup has been downloaded,
   (3) the owner typed the confirmation phrase. Writes are chunked batches; a failure part-way is safe to re-run.
   Never touched: accounts/passwords, products, categories, prices, economics, coupons, newsletter, reviews, reports, settings. */
const LAUNCH_PHRASE='ابدأ من الصفر';
const LN_CHUNK=400;                                   /* Firestore allows 500 writes per batch */
let lnData=null,lnBacked=false,lnRunning=false;

/* the fields that make a customer "brand new" again (name, e-mail, nick, avatar, region, favourites, referredBy… stay) */
function launchUserFields(pts,clearNotifs){
  const f={points:pts,rewardPool:0,orders:0,totalSpend:0,redeemed:0,referrals:0,refRewarded:false,
    streak:0,lastLogin:null,spins:0,lastSpinAt:0,gifts:0,shares:0,claimedMilestones:[],badges:['newcomer'],pendPts:0,pendPool:0,pendRefPts:0,pendLog:[]};   /* the "under review" bucket is zeroed with everything else */
  if(clearNotifs)f.notifications=[];
  return f;
}
let lnLinkUrl='';
function launchReset(){                               /* called when the tab opens */
  lnData=null;lnBacked=false;
  if(lnLinkUrl){try{URL.revokeObjectURL(lnLinkUrl);}catch(_){}lnLinkUrl='';}
  const set=(id,h)=>{const el=document.getElementById(id);if(el)el.innerHTML=h;};
  set('lnScan','');set('lnBackupMsg','');set('lnProg','');
  const p=document.getElementById('lnPhrase');if(p)p.value='';
  const sv=document.getElementById('lnSaved');if(sv)sv.checked=false;
  const row=document.getElementById('lnSavedRow');if(row)row.style.display='none';
  const lk=document.getElementById('lnBackupLink');if(lk)lk.style.display='none';
  launchGate();
}
/* the run button opens only when all four are true — and the list under it says which one is still missing */
function launchGate(){
  const run=document.getElementById('lnRunBtn');if(!run)return;
  const typed=(document.getElementById('lnPhrase').value||'').trim()===LAUNCH_PHRASE;
  const saved=!!document.getElementById('lnSaved')?.checked;
  const rows=[[!!lnData,'1) فحص ما سيتأثر'],[lnBacked,'2) تجهيز النسخة الاحتياطية'],[lnBacked&&saved,'تأكيد أن الملف محفوظ على جهازك'],[typed,'كتابة عبارة التأكيد «'+LAUNCH_PHRASE+'»']];
  const box=document.getElementById('lnChecklist');
  if(box)box.innerHTML=rows.map(([ok,t])=>`<div class="${ok?'ok':''}"><i class="fa-solid ${ok?'fa-circle-check':'fa-circle'}"></i> ${esc(t)}</div>`).join('');
  run.disabled=!(lnData&&lnBacked&&saved&&typed&&!lnRunning);
}
async function launchScan(){
  const box=document.getElementById('lnScan'),btn=document.getElementById('lnScanBtn');
  box.innerHTML=loading();btn.disabled=true;lnBacked=false;
  document.getElementById('lnBackupMsg').textContent='';document.getElementById('lnSaved').checked=false;
  document.getElementById('lnSavedRow').style.display='none';document.getElementById('lnBackupLink').style.display='none';launchGate();
  try{
    const read=async c=>(await db.collection(c).get()).docs.map(d=>({id:d.id,data:d.data()}));
    const [users,orders,econ,claims]=await Promise.all([read('users'),read('orders'),read('order_econ'),read('reward_claims')]);
    let log=null;try{const l=await db.collection('settings').doc('launchLog').get();log=l.exists?l.data():null;}catch(e){}
    lnData={users,orders,econ,claims,log,at:new Date().toISOString()};
    const pts=users.reduce((s,u)=>s+(Math.max(0,Math.floor(Number(u.data.points)||0))),0);
    const pool=users.reduce((s,u)=>s+(Number(u.data.rewardPool)||0),0);
    const withPts=users.filter(u=>(Number(u.data.points)||0)>0).length;
    const nots=users.reduce((s,u)=>s+((u.data.notifications||[]).length),0);
    const byStatus={};orders.forEach(o=>{const k=o.data.status||'—';byStatus[k]=(byStatus[k]||0)+1;});
    const cell=(n,l,c)=>`<div class="stat-card"><span class="stat-val"${c?` style="color:${c}"`:''}>${esc(Number(n).toLocaleString('en-US'))}</span><span class="stat-lbl">${esc(l)}</span></div>`;
    box.innerHTML=`<div class="ln-grid">
      ${cell(users.length,'حساب (لن يُحذف)')}${cell(withPts,'حساب لديه نقاط','var(--gold)')}${cell(pts,'مجموع النقاط → سيصبح 0','var(--gold)')}${cell(pool,'صندوق مكافآت (دج) → 0','var(--gold)')}
      ${cell(orders.length,'طلب → سيُحذف','var(--red)')}${cell(econ.length,'سجل أرباح → سيُحذف','var(--red)')}${cell(claims.length,'طلب مكافأة → سيُحذف','var(--red)')}${cell(nots,'إشعار عملاء (اختياري)')}
    </div>
    ${orders.length?`<p class="pf-hint" style="margin-top:10px">حالات الطلبات: ${Object.entries(byStatus).map(([k,v])=>`${esc(k)} ${esc(v)}`).join(' · ')}</p>`:''}
    ${orders.some(o=>o.data.status!=='done'&&o.data.status!=='cancelled'&&o.data.status!=='rejected')?`<div class="adm-card" style="border-color:var(--gold);margin-top:10px"><i class="fa-solid fa-triangle-exclamation" style="color:var(--gold)"></i> يوجد طلبات غير مكتملة (قيد الانتظار/المعالجة). إن كان بينها طلب <b>حقيقي</b> لم تسلّمه فسلّمه أولاً — الحذف نهائي.</div>`:''}
    ${log?`<div class="adm-card" style="border-color:var(--red);margin-top:10px"><i class="fa-solid fa-clock-rotate-left" style="color:var(--red)"></i> سبق تنفيذ الإطلاق الجديد في <b>${esc(String(log.at||'').slice(0,16).replace('T',' '))}</b>. التنفيذ مرة أخرى سيحذف كل ما جرى منذ ذلك الوقت.</div>`:''}`;
  }catch(e){
    lnData=null;box.innerHTML=errState('تعذّر الفحص: '+(e&&e.message||'خطأ')+' — تأكد أن قواعد Firestore منشورة وأنك مسجّل بحساب المالك.');
  }finally{btn.disabled=false;launchGate();}
}
const lnIsIOS=()=>/iPhone|iPad|iPod/.test(navigator.userAgent)||(navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1);
function lnBackupReady(){                              /* the file exists and was handed to the device: now the owner must confirm it is saved */
  lnBacked=true;
  const row=document.getElementById('lnSavedRow');if(row)row.style.display='flex';
  launchGate();
}
async function launchBackup(){
  const btn=document.getElementById('lnBackupBtn'),msg=document.getElementById('lnBackupMsg');
  if(lnRunning)return;
  if(!lnData){await launchScan();if(!lnData)return;}  /* the button scans first when the owner skipped step 1 */
  const dump=rows=>rows.map(r=>({id:r.id,...r.data}));
  const payload={app:'glitch-q',kind:'launch-reset-backup',exportedAt:new Date().toISOString(),
    note:'نسخة قبل «إطلاق جديد». تحوي أكواد مُسلَّمة وبيانات عملاء — احتفظ بها بأمان.',
    counts:{users:lnData.users.length,orders:lnData.orders.length,order_econ:lnData.econ.length,reward_claims:lnData.claims.length},
    users:dump(lnData.users),orders:dump(lnData.orders),order_econ:dump(lnData.econ),reward_claims:dump(lnData.claims)};
  const name='glitchq-backup-'+new Date().toISOString().slice(0,16).replace(/[:T]/g,'-')+'.json';
  const blob=new Blob([JSON.stringify(payload,null,1)],{type:'application/json'});
  const kb=Math.round(blob.size/1024).toLocaleString('en-US');
  if(lnLinkUrl){try{URL.revokeObjectURL(lnLinkUrl);}catch(_){}}
  lnLinkUrl=URL.createObjectURL(blob);
  const link=document.getElementById('lnBackupLink');link.href=lnLinkUrl;link.setAttribute('download',name);link.style.display='';
  const done=how=>{msg.innerHTML='<i class="fa-solid fa-circle-check" style="color:var(--green)"></i> الملف جاهز ('+esc(kb)+' KB) — '+how;lnBackupReady();};
  /* iPhone/iPad: the share sheet ("Save to Files") is the dependable way; a plain download can open the JSON in the tab instead */
  if(lnIsIOS()&&navigator.canShare&&typeof File==='function'){
    try{
      const file=new File([blob],name,{type:'application/json'});
      if(navigator.canShare({files:[file]})){
        await navigator.share({files:[file],title:'نسخة Glitch Q الاحتياطية'});
        done('تمت المشاركة. تأكد أنك اخترت «حفظ في الملفات».');return;
      }
    }catch(e){
      if(e&&e.name==='AbortError'){msg.innerHTML='<span style="color:var(--gold)">أُغلقت نافذة الحفظ قبل الحفظ. اضغط الزر مرة أخرى واختر «حفظ في الملفات».</span>';return;}
      /* any other failure (e.g. the tap was "too old" after the automatic scan): use the link below, which is a fresh tap */
      msg.innerHTML='<span style="color:var(--gold)">اضغط الزر الثاني «اضغط هنا لحفظ الملف» أدناه لحفظ النسخة.</span>';lnBackupReady();return;
    }
  }
  const a=document.createElement('a');a.href=lnLinkUrl;a.download=name;document.body.appendChild(a);a.click();a.remove();
  done('بدأ التنزيل. إن لم يظهر الملف في «التنزيلات» فاستخدم الزر الثاني أدناه.');
}
async function launchRun(){
  if(lnRunning||!lnData||!lnBacked||!document.getElementById('lnSaved').checked)return;
  if((document.getElementById('lnPhrase').value||'').trim()!==LAUNCH_PHRASE){aToast('اكتب عبارة التأكيد كما هي','warn');return;}
  if(!RL.ok('launch-run',2,300000)){aToast('انتظر قليلاً','warn');return;}
  const keepPts=Math.max(0,Math.min(100,Math.floor(Number(document.getElementById('lnPts').value)||0)));
  const clearNotifs=document.getElementById('lnNotifs').checked,clearStats=document.getElementById('lnStats').checked;
  if(!confirm(`سيتم الآن: حذف ${lnData.orders.length} طلب وتصفير ${lnData.users.length} حساب. هذا نهائي. هل نسخت الملف الاحتياطي؟`))return;
  lnRunning=true;launchGate();
  const prog=document.getElementById('lnProg');
  const total=lnData.orders.length*2+lnData.econ.length+lnData.claims.length+lnData.users.length+(clearStats?1:0);
  let done=0;
  const draw=(msg,err)=>{prog.innerHTML=`<div class="ln-bar"><i style="width:${total?Math.round(done/total*100):100}%"></i></div><div class="pf-hint"${err?' style="color:var(--red)"':''}>${esc(msg)} (${done.toLocaleString('en-US')} / ${total.toLocaleString('en-US')})</div>`;};
  const chunked=async(label,rows,mk)=>{
    for(let i=0;i<rows.length;i+=LN_CHUNK){
      const b=db.batch();rows.slice(i,i+LN_CHUNK).forEach(r=>mk(b,r));
      await b.commit();done+=Math.min(LN_CHUNK,rows.length-i);draw(label);
    }
  };
  let step='';
  try{
    draw('بدء التنفيذ…');
    step='حذف الطلبات';          await chunked(step,lnData.orders,(b,r)=>b.delete(db.collection('orders').doc(r.id)));
    step='حذف صور الوصولات';     await chunked(step,lnData.orders,(b,r)=>b.delete(db.collection('order_receipts').doc(r.id)));
    step='حذف سجلّ الأرباح';     await chunked(step,lnData.econ,(b,r)=>b.delete(db.collection('order_econ').doc(r.id)));
    step='حذف طلبات المكافآت';   await chunked(step,lnData.claims,(b,r)=>b.delete(db.collection('reward_claims').doc(r.id)));
    const f=launchUserFields(keepPts,clearNotifs);
    step='تصفير الحسابات';       await chunked(step,lnData.users,(b,r)=>b.update(db.collection('users').doc(r.id),f));
    if(clearStats){step='تصفير عدّاد الزوار';await db.collection('settings').doc('stats').set({visitors:0},{merge:true});done++;draw(step);}
    step='تسجيل العملية';
    const who=(typeof auth!=='undefined'&&auth.currentUser&&auth.currentUser.email)||'';
    await db.collection('settings').doc('launchLog').set({at:new Date().toISOString(),by:who,orders:lnData.orders.length,order_econ:lnData.econ.length,reward_claims:lnData.claims.length,users:lnData.users.length,pointsAfter:keepPts,clearedNotifications:clearNotifs});
    /* verify against the database, not against what we meant to write */
    const left=async c=>(await db.collection(c).get()).docs.length;
    const [o,e,c,us,rcpt]=await Promise.all([left('orders'),left('order_econ'),left('reward_claims'),db.collection('users').get(),left('order_receipts')]);
    const dirty=us.docs.filter(d=>{const u=d.data();return (Number(u.points)||0)!==keepPts||(Number(u.rewardPool)||0)!==0||(Number(u.orders)||0)!==0;}).length;
    const good=o===0&&e===0&&c===0&&dirty===0&&rcpt===0;
    prog.innerHTML=`<div class="adm-card" style="border-color:${good?'var(--green)':'var(--red)'}"><i class="fa-solid ${good?'fa-circle-check':'fa-triangle-exclamation'}" style="color:${good?'var(--green)':'var(--red)'}"></i> ${good
      ?`<b>تم الإطلاق الجديد.</b> الطلبات المتبقية: 0 · سجل الأرباح: 0 · طلبات المكافآت: 0 · حسابات فيها نقاط غير ${keepPts}: 0 (من ${us.docs.length.toLocaleString('en-US')} حساب).`
      :`<b>اكتمل التنفيذ لكن التحقق وجد بقايا:</b> طلبات ${o} · وصولات ${rcpt} · أرباح ${e} · مكافآت ${c} · حسابات غير مصفّرة ${dirty}. أعد الفحص ثم نفّذ مرة أخرى (آمن).`}</div>`;
    aToast(good?'تم الإطلاق الجديد':'بقيت عناصر — أعد التنفيذ',good?'ok':'warn');
    lnData=null;lnBacked=false;document.getElementById('lnScan').innerHTML='';document.getElementById('lnSaved').checked=false;document.getElementById('lnSavedRow').style.display='none';
    document.getElementById('lnPhrase').value='';
  }catch(err){
    draw('توقف عند «'+step+'»: '+(err&&err.message||'خطأ')+' — ما نُفّذ قبلها تم، وإعادة الفحص ثم التنفيذ آمنة.',true);
    aToast('توقف التنفيذ: '+step,'err');
    lnData=null;lnBacked=false;document.getElementById('lnSaved').checked=false;document.getElementById('lnSavedRow').style.display='none';   /* the lists are stale now: a retry starts from a fresh scan + backup */
  }finally{lnRunning=false;launchGate();}
}
window.launchScan=launchScan;window.launchBackup=launchBackup;window.launchRun=launchRun;window.launchGate=launchGate;window.launchReset=launchReset;

/* ══ NEWSLETTER COMPOSER ══
   The page only collects the text. Rendering (preview), the test mail and the real send all happen in the Worker, which checks
   that the caller is the owner. The real send unlocks only after a test mail for the SAME content went out to the owner. */
const NL_ERR={'The button needs a label':'اكتب نص الزر (مثلاً: تسوّق الآن) أو امسح الرابط','The button link is not valid':'رابط الزر غير صالح — اكتب عنوان موقع مثل glitchqq.github.io/glitch-q','Subject required':'اكتب عنواناً للرسالة (3 أحرف على الأقل)','Message is too short':'نص الرسالة قصير جداً','The button needs a label and an https link':'الزر يحتاج نصاً ورابطاً يبدأ بـ https://','Email sending limit reached':'وصلت حد الإرسال في Brevo (غالباً 300 يومياً). اضغط الإرسال غداً لإكمال الباقي.','Email not configured':'مفتاح Brevo أو إعدادات الـWorker غير مكتملة','Email provider refused the message':'مزوّد البريد (Brevo) رفض الرسالة','Too many requests':'محاولات كثيرة — انتظر قليلاً','Forbidden':'هذا الحساب ليس حساب المالك'};
let nlTested='',nlBusy=false,nlSch='dark';
/* The button link: what is typed → a safe https address (same rules as the Worker's nlUrl). '' = not a web address. */
function nlNormUrl(raw){
  let u=String(raw==null?'':raw).replace(/[\u0000-\u001f\u007f]/g,'').trim().slice(0,600);
  if(!u)return '';
  if(/^(javascript|data|vbscript|file|blob|about|mailto|tel):/i.test(u))return '';
  if(/\s/.test(u.split(/[/?#]/)[0]))return '';
  if(/^http:\/\//i.test(u))u='https://'+u.slice(7);else if(!/^https:\/\//i.test(u))u='https://'+u.replace(/^\/+/,'');
  try{const x=new URL(u);if(x.protocol!=='https:'||x.username||x.password||!/^[a-z0-9-]+(?:\.[a-z0-9-]+)*\.[a-z]{2,}$/i.test(x.hostname))return '';return x.href.slice(0,500);}catch(e){return '';}
}
function nlVals(){const g=id=>(document.getElementById(id)?.value||'');const rawUrl=g('nlCtaUrl').trim();return{subject:g('nlSubject').trim(),preheader:g('nlPre').trim(),body:g('nlBody'),ctaLabel:g('nlCta').trim(),ctaUrl:nlNormUrl(rawUrl)||rawUrl};}
/* shows, as the owner types, what the button will really point to — so a wrong link is seen before the preview, not after */
function nlHint(){
  const h=document.getElementById('nlCtaHint');if(!h)return;
  const raw=(document.getElementById('nlCtaUrl')?.value||'').trim(),label=(document.getElementById('nlCta')?.value||'').trim();
  if(!raw&&!label){h.textContent='';h.className='nl-hint';return;}
  const u=nlNormUrl(raw);
  if(raw&&!u){h.className='nl-hint bad';h.textContent='هذا ليس عنوان موقع صالحاً (مثال: glitchqq.github.io/glitch-q)';return;}
  if(raw&&!label){h.className='nl-hint bad';h.textContent='اكتب نص الزر أيضاً (مثلاً: تسوّق الآن)';return;}
  if(label&&!raw){h.className='nl-hint bad';h.textContent='اكتب رابط الزر أيضاً';return;}
  h.className='nl-hint ok';h.textContent='سيفتح الزر: '+u;
}
function nlFixUrl(){const el=document.getElementById('nlCtaUrl');if(!el)return;const u=nlNormUrl(el.value);if(u&&u!==el.value.trim())el.value=u;nlHint();nlGate();}
function nlScheme(x){nlSch=x==='light'?'light':'dark';document.getElementById('nlSchDark')?.classList.toggle('on',nlSch==='dark');document.getElementById('nlSchLight')?.classList.toggle('on',nlSch==='light');if(document.getElementById('nlPreviewBox')?.style.display==='block')nlPreview();}
/* a content fingerprint: same text → same campaign (so a second press continues it, never duplicates); edited text → a new campaign */
function nlCampaign(v){const s=[v.subject,v.preheader,v.body.replace(/\r/g,''),v.ctaLabel,v.ctaUrl].join('\u0001');let a=5381,b=52711;for(let i=0;i<s.length;i++){const c=s.charCodeAt(i);a=((a*33)^c)>>>0;b=((b*31)+c)>>>0;}return 'c'+a.toString(36)+b.toString(36)+s.length.toString(36);}
function nlDirty(){
  const v=nlVals(),len=document.getElementById('nlLen');if(len)len.textContent=v.body.length;
  nlHint();nlGate();
}
function nlGate(){
  const btn=document.getElementById('nlSendBtn');if(!btn)return;const v=nlVals();
  const ready=v.subject.length>=3&&v.body.trim().length>=10&&nlTested===nlCampaign(v)&&!nlBusy;
  btn.disabled=!ready;
  btn.title=ready?'':'أرسل تجربة لبريدك لنفس النص أولاً';
}
function nlSay(id,html){const el=document.getElementById(id);if(el)el.innerHTML=html;}
async function nlPost(mode,extra){
  const v=nlVals();
  try{
    const tok=await auth.currentUser.getIdToken();
    const r=await fetch(WORKER+'/admin/newsletter',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(Object.assign({idToken:tok,mode,scheme:nlSch},v,extra||{}))});
    const j=await r.json().catch(()=>({}));
    return Object.assign({status:r.status,ok:!!(r.ok&&j.ok)},j,{error:j.error?(NL_ERR[j.error]||j.error):(r.ok?'':'خطأ '+r.status)});
  }catch(e){return{ok:false,error:'تعذّر الاتصال بالخادم'};}
}
async function nlPreview(){
  const b=document.getElementById('nlPreviewBtn');b.disabled=true;nlSay('nlMsg','جاري التحضير…');
  const r=await nlPost('preview');b.disabled=false;
  if(!r.ok){nlSay('nlMsg','<span style="color:var(--red)">'+esc(r.error)+'</span>');return;}
  nlSay('nlMsg','');document.getElementById('nlPreviewBox').style.display='block';
  document.getElementById('nlFrame').srcdoc=r.html;
}
async function nlTest(){
  if(nlBusy)return;nlBusy=true;const b=document.getElementById('nlTestBtn');b.disabled=true;nlSay('nlMsg','جاري إرسال التجربة…');
  const r=await nlPost('test');nlBusy=false;b.disabled=false;
  if(!r.ok){nlSay('nlMsg','<span style="color:var(--red)">'+esc(r.error)+'</span>');nlGate();return;}
  nlTested=nlCampaign(nlVals());
  nlSay('nlMsg','<span style="color:var(--green)"><i class="fa-solid fa-circle-check"></i> أُرسلت التجربة إلى '+esc(r.to||'بريدك')+'. افتحها (وتحقق من الوصول وشكل الشعار ورابط إلغاء الاشتراك)، ثم أرسل للمشتركين.</span>');
  nlGate();
}
async function nlSend(){
  if(nlBusy)return;const v=nlVals(),camp=nlCampaign(v);
  if(nlTested!==camp){aToast('أرسل تجربة لنفس النص أولاً','warn');return;}
  if(!RL.ok('nl-send',3,60000)){aToast('انتظر قليلاً','warn');return;}
  const max=Math.max(1,Math.min(1000,Math.floor(Number(document.getElementById('nlMax').value)||250)));
  const n=Number(window.nlCount)||0;
  if(!confirm('سيُرسل «'+v.subject+'» إلى '+(n?'حتى '+n+' مشترك':'المشتركين')+' (بحد أقصى '+max+' في هذه المرة). من وصلته هذه النشرة من قبل يُتخطّى. متابعة؟'))return;
  nlBusy=true;nlGate();const b=document.getElementById('nlSendBtn');b.disabled=true;nlSay('nlSendMsg','<span class="pf-hint">جاري الإرسال… لا تغلق الصفحة.</span>');
  const r=await nlPost('send',{campaign:camp,max});nlBusy=false;
  if(r.ok){
    nlSay('nlSendMsg','<div class="adm-card" style="border-color:var(--green)"><i class="fa-solid fa-circle-check" style="color:var(--green)"></i> أُرسلت إلى <b>'+esc(r.sent)+'</b> مشترك'+(r.already?' (تخطّينا '+esc(r.already)+' وصلتهم من قبل)':'')+'.'+(r.remaining>0?' <b>بقي '+esc(r.remaining)+'</b> — اضغط الإرسال مرة أخرى (اليوم أو غداً) لإكمال الباقي.':' اكتمل الإرسال لكل المشتركين.')+'</div>');
    aToast('تم الإرسال','ok');
  }else{
    nlSay('nlSendMsg','<div class="adm-card" style="border-color:var(--red)"><i class="fa-solid fa-triangle-exclamation" style="color:var(--red)"></i> '+esc(r.error)+(r.sent?' — أُرسلت قبل التوقف إلى '+esc(r.sent)+' مشترك'+(r.remaining?' وبقي '+esc(r.remaining):''):'')+'. إعادة الضغط آمنة: لن تصل الرسالة لأحد مرتين.</div>');
    aToast('توقف الإرسال','err');
  }
  nlGate();
}
window.nlDirty=nlDirty;window.nlPreview=nlPreview;window.nlTest=nlTest;window.nlSend=nlSend;
/* ══ AI writing assistant (Worker /admin/ai/draft, owner only) ══
   It only PROPOSES text: the answer is put into the editor's fields and nothing is sent or saved. A new text is a new campaign, so the
   «send a test first» rule applies to it as to anything the owner types. Messages are written with textContent (nothing from the server becomes markup). */
const AI_ERR={ai_not_configured:'المساعد غير مُفعّل بعد. في Cloudflare ← Workers ← glitchq-proxy ← Settings ← Bindings ← Add ← Workers AI، وسمِّ المتغيّر AI (مجاني ضمن حدّ يومي) — أو أضف سرّاً باسم ANTHROPIC_API_KEY لجودة أعلى (مدفوع بالاستخدام). ثم انشر الـWorker من جديد.',ai_daily_limit:'بلغت الحدّ اليومي للمسودات. جرّب غداً أو ارفع AI_DAILY_MAX في إعدادات الـWorker.','Too many requests':'محاولات كثيرة، انتظر دقيقة.',ai_failed:'تعذّر على الذكاء الاصطناعي الرد الآن. أعد المحاولة بعد قليل.',ai_quota:'استهلكتَ الحصة المجانية اليومية لـWorkers AI (10,000 وحدة). تتجدد تلقائياً عند منتصف الليل بتوقيت UTC (الواحدة صباحاً في الجزائر). للاستمرار الآن أضف السر ANTHROPIC_API_KEY في الـWorker.',ai_bad_output:'جاءت إجابة غير صالحة. أعد المحاولة أو غيّر الوصف قليلاً.','Brief too short':'الوصف قصير جداً.',Forbidden:'غير مصرح'};
function aiSay(id,text,cls){const el=document.getElementById(id);if(!el)return;el.className='ai-msg'+(cls?' '+cls:'');el.textContent=text;}
async function aiDraft(kind){
  kind=kind==='notice'?'notice':'newsletter';
  const P=kind==='notice'?{b:'aiNBrief',l:'aiNLang',btn:'aiNBtn',m:'aiNMsg'}:{b:'aiNlBrief',l:'aiNlLang',btn:'aiNlBtn',m:'aiNlMsg'};
  const brief=(document.getElementById(P.b).value||'').trim(),btn=document.getElementById(P.btn);
  if(brief.replace(/\s+/g,'').length<5){aiSay(P.m,'اكتب عنوان الرسالة أو وصفاً لها (5 أحرف على الأقل).','bad');return;}
  const lang=document.getElementById(P.l).value==='en'?'en':'ar',payload={kind,brief,lang};
  if(kind==='newsletter'){
    const v=nlVals(),has=!!(v.subject||v.body.trim());
    if(document.getElementById('aiNlCur').checked){if(!has){aiSay(P.m,'لا يوجد نص حالي لأبدأ منه — اكتب شيئاً أو ألغِ الخيار.','bad');return;}payload.current={subject:v.subject,preheader:v.preheader,ctaLabel:v.ctaLabel,body:v.body};}
    else if(has&&!confirm('المسودة الجديدة ستحلّ محل العنوان والنص المكتوبين الآن. متابعة؟'))return;
  }else{
    if((document.getElementById('bcTitle').value.trim()||document.getElementById('bcBody').value.trim())&&!confirm('الاقتراح سيحلّ محل العنوان والنص المكتوبين الآن. متابعة؟'))return;
  }
  btn.disabled=true;aiSay(P.m,'جاري الكتابة… (قد يستغرق حتى نصف دقيقة)');
  const r=await adminWk('/admin/ai/draft',payload);btn.disabled=false;
  if(!r.ok||!r.data||!r.data.draft){
    const e=r.data&&r.data.error;let t=AI_ERR[e]||(r.status?'تعذّر: خطأ '+r.status:'تعذّر الاتصال بالخادم');
    /* the Worker (owner-only endpoint) says WHICH model refused and why: show it so the cause is never a guess */
    if(e==='ai_failed'&&r.data.why)t+=' — السبب: '+String(r.data.why).slice(0,160);
    if(e==='ai_failed'&&r.status===502&&!r.data.why&&!r.data.tried)t+=' (إن استمر الخطأ فالـWorker المنشور قديم: الصق أحدث worker.js ثم اضغط «اختبر المساعد الذكي» في فحص النظام)';
    aiSay(P.m,t,'bad');return;}
  const d=r.data.draft,w=Array.isArray(r.data.warnings)?r.data.warnings:[],notes=[];
  if(kind==='newsletter'){
    document.getElementById('nlSubject').value=d.subject||'';document.getElementById('nlPre').value=d.preheader||'';document.getElementById('nlBody').value=d.body||'';
    if(d.ctaLabel){if(document.getElementById('nlCtaUrl').value.trim())document.getElementById('nlCta').value=d.ctaLabel;else notes.push('اقترح نصاً للزر: «'+d.ctaLabel+'». اكتب رابط الزر بنفسك ليظهر.');}
    nlDirty();
  }else{document.getElementById('bcTitle').value=d.title||'';document.getElementById('bcBody').value=d.body||'';}
  const num=w.find(x=>/^numbers:/.test(x));
  if(num)notes.push('انتبه: ظهرت أرقام لم تذكرها أنت ('+num.slice(8).split(',').join('، ')+'). تأكد منها أو احذفها.');
  if(w.includes('stripped'))notes.push('حذفتُ روابط أو عناوين بريد أضافها الذكاء الاصطناعي؛ الرابط تكتبه أنت في خانة الزر.');
  aiSay(P.m,'تمّت كتابة المسودة'+(kind==='newsletter'?' في الحقول أدناه':' في الحقلين أدناه')+' — راجعها وعدّلها كما تشاء. لم يُرسَل شيء. '+notes.join(' '),notes.length?'warn':'ok');
}
window.aiDraft=aiDraft;


/* ══ RETENTION MESSAGES (settings/retention is owner-only; the engine itself runs in the Worker) ══ */
const RET_DEF={on:false,ownerRemind:true,abandonedHrs:3,winbackDays:30,expiryWarnDays:30,thanksDays:2,remindMin:10,perDay:40,quietFrom:22,quietTo:9,boostDays:7};
function retRead(){
  const n=(id,lo,hi,d)=>{const v=Math.floor(Number(document.getElementById(id).value));return Number.isFinite(v)?Math.min(hi,Math.max(lo,v)):d;};
  return {on:document.getElementById('retOn').checked,ownerRemind:document.getElementById('retOwn').checked,
    remindMin:n('retRemind',5,120,10),abandonedHrs:n('retAband',1,48,3),winbackDays:n('retWin',7,180,30),boostDays:n('retBoost',1,30,7),
    expiryWarnDays:n('retExpW',7,90,30),thanksDays:n('retThanks',1,14,2),perDay:n('retDay',0,150,40),quietFrom:n('retQF',0,23,22),quietTo:n('retQT',0,23,9)};
}
function retFill(r){
  r=Object.assign({},RET_DEF,r||{});
  document.getElementById('retOn').checked=r.on===true;document.getElementById('retOwn').checked=r.ownerRemind!==false;
  [['retRemind','remindMin'],['retAband','abandonedHrs'],['retWin','winbackDays'],['retBoost','boostDays'],['retExpW','expiryWarnDays'],['retThanks','thanksDays'],['retDay','perDay'],['retQF','quietFrom'],['retQT','quietTo']].forEach(([id,k])=>{document.getElementById(id).value=r[k];});
}
function retDirty(){const m=document.getElementById('retMsg');if(m)m.textContent='تغييرات غير محفوظة';}
async function retPost(body){
  try{
    const tok=await auth.currentUser.getIdToken();
    const r=await fetch(WORKER+'/admin/retention',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(Object.assign({idToken:tok},body))});
    const j=await r.json().catch(()=>({}));
    return Object.assign({status:r.status,ok:!!(r.ok&&j.ok)},j);
  }catch(e){return{ok:false,status:0};}
}
async function retLoad(){
  try{
    const d=await db.collection('settings').doc('retention').get();
    retFill(d.exists?d.data():null);
    document.getElementById('retMsg').textContent='';
  }catch(e){document.getElementById('retMsg').textContent='تعذّر قراءة الإعدادات';}
  const st=document.getElementById('retStat');if(!st)return;
  const j=await retPost({action:'status'});
  st.innerHTML=j.ok?`المشتركون بالموافقة على الرسائل التسويقية: <b>${esc(String(j.consenting>=500?'500+':j.consenting))}</b> · الساعة الآن بالجزائر: <b>${esc(String(j.hour))}</b>:00 ${j.quiet?'(ساعات هدوء: لا تُرسَل رسائل الآن)':''}`
    :'<span style="color:var(--amber)">تعذّر قراءة حالة المحرّك من الخادم (هل نُشر الـWorker الجديد؟)</span>';
}
async function retSave(){
  const r=retRead();
  if(r.on&&!document.getElementById('retOn').dataset.ok){
    if(!confirm('ستبدأ رسائل الاحتفاظ بالوصول إلى الزبائن الذين وافقوا عليها. هل راجعتَ صفحة الشروط والخصوصية وأنت مطمئن لصياغتها؟'))return;
    document.getElementById('retOn').dataset.ok='1';
  }
  if(!RL.ok('ret-save',6,60000)){aToast('انتظر قليلاً','warn');return;}
  const btn=document.getElementById('retSaveBtn');btn.disabled=true;
  try{
    await db.collection('settings').doc('retention').set(r);
    document.getElementById('retMsg').textContent='تم الحفظ';aToast('تم حفظ إعدادات رسائل الاحتفاظ','ok');retFill(r);retLoad();
  }catch(err){aToast('خطأ: '+err.message,'err');}
  finally{btn.disabled=false;}
}
const RET_LABELS={owner:'تذكيرات لك',abandoned:'طلبات متروكة',winback:'عودة زبائن غائبين',expiry:'تنبيه قرب الانتهاء',thanks:'رسائل شكر',swept:'حسابات انتهت نقاطها وصُفِّرت',mails:'إيميلات أُرسلت'};
async function retRun(dry){
  if(!dry&&!confirm('سيُنفَّذ المحرّك الآن فعلياً: قد تصل رسائل لزبائن مؤهلين (حسب الحدود أعلاه). متابعة؟'))return;
  if(!RL.ok('ret-run',6,60000)){aToast('انتظر قليلاً','warn');return;}
  const out=document.getElementById('retOut');out.textContent='...';
  const j=await retPost({action:'run',dry});
  if(!j.ok){out.innerHTML=j.status===429?'طلبات كثيرة — انتظر 10 دقائق':'تعذّر التشغيل (تحقق من نشر الـWorker الجديد)';return;}
  const r=j.result||{};
  const parts=Object.keys(RET_LABELS).filter(k=>Number(r[k])>0).map(k=>`${RET_LABELS[k]}: <b>${Number(r[k])}</b>`);
  out.innerHTML=(dry?'<b>معاينة</b> — لم يُرسَل شيء. ':'<b>تم التنفيذ.</b> ')+(r.skipped?`<span style="color:var(--amber)">تخطّى: ${esc(String(r.skipped))}</span> `:'')+(parts.length?parts.join(' · '):'لا يوجد ما يستحق الإرسال الآن');
}

/* ══ Duplicates: one person, one row ══ (Worker mode "clean"; the Worker also does it before every send) */
async function nlClean(){
  const b=document.getElementById('nlCleanBtn');if(b)b.disabled=true;
  const r=await nlPost('clean');if(b)b.disabled=false;
  if(!r.ok){aToast(r.error||'تعذّر التنظيف (تأكد من نشر Worker v23)','err');return;}
  aToast(r.removed?`تم حذف ${r.removed} تكرار — الباقي ${r.after} مشترك`:'لا يوجد تكرار — القائمة نظيفة','ok');
  if(typeof loadNewsletter==='function')loadNewsletter();
}

/* ══ SYSTEM CHECK — asks the Worker, which asks Brevo / Firebase / Telegram / the push service for real ══ */
const DG_KIND={reset:'إعادة تعيين كلمة المرور',verify:'تفعيل الحساب',code:'كود الطلب',invoice:'فاتورة',newsletter:'النشرة',retention:'تذكير/عرض',alert:'تنبيه دخول',notice:'إشعار',test:'تجربة'};
function dgRow(kind,title,fix){const ic=kind==='ok'?'circle-check':kind==='warn'?'triangle-exclamation':'circle-xmark';return `<div class="dg-row dg-${kind}"><i class="fa-solid fa-${ic}"></i><div><b>${title}</b>${fix?`<div class="fix">${fix}</div>`:''}</div></div>`;}
function dgAgo(ms){if(!ms)return '—';const m=Math.round((Date.now()-ms)/60000);if(m<1)return 'الآن';if(m<60)return 'قبل '+m+' دقيقة';const h=Math.round(m/60);if(h<48)return 'قبل '+h+' ساعة';return 'قبل '+Math.round(h/24)+' يوماً';}
function diagHtml(d){
  const rows=[];
  rows.push(d.v>=25?dgRow('ok','نسخة الـWorker المنشورة: v'+esc(d.v)):dgRow('bad','نسخة الـWorker قديمة (v'+esc(d.v)+')','الصق ملف worker.js الجديد (v25: الطلب المسبق للمنتج النافد) في Cloudflare ثم Deploy.'));
  const b=d.brevo||{};
  if(!d.secrets.brevo||b.why==='no_key')rows.push(dgRow('bad','مفتاح Brevo غير موجود في الـWorker','Cloudflare ← Workers ← glitchq-proxy ← Settings ← Variables and Secrets ← أضف BREVO_API_KEY (Secret). بدونه لا يُرسل أي إيميل: لا كود ولا إعادة تعيين ولا فاتورة.'));
  else if(!b.ok)rows.push(dgRow('bad','Brevo رفض المفتاح (رمز '+esc(b.status)+')','المفتاح خاطئ أو ملغى. أنشئ مفتاحاً جديداً: Brevo ← SMTP & API ← API Keys، وضعه في BREVO_API_KEY.'));
  else{
    const cr=(b.plan||[]).map(p=>Number(p.credits)).filter(n=>n>=0);const left=cr.length?Math.min.apply(null,cr):null;
    rows.push(left!==null&&left<40?dgRow('warn','Brevo يعمل — لكن المتبقي اليوم '+esc(left)+' رسالة فقط','الحد المجاني ~300 يومياً مشترك بين كل الرسائل. عند نفاده لا يصل شيء حتى الغد.'):dgRow('ok','Brevo يعمل'+(left!==null?' — المتبقي اليوم: '+esc(left)+' رسالة':'')));
    const sd=b.sender||{};
    if(!sd.found)rows.push(dgRow('bad','عنوان المُرسِل '+esc(sd.email)+' غير مسجّل في Brevo','Brevo ← Senders, Domains & Dedicated IPs ← Senders ← Add a sender، فعّله من رسالة التأكيد. هذا أشهر سبب لعدم وصول الرسائل.'));
    else if(!sd.active)rows.push(dgRow('bad','عنوان المُرسِل '+esc(sd.email)+' غير مفعّل في Brevo','افتح رسالة التأكيد التي أرسلها Brevo لهذا العنوان واضغط التفعيل.'));
    if(sd.freeMailbox)rows.push(dgRow('warn','المُرسِل عنوان Gmail — الرسائل قد تذهب إلى «الرسائل غير المرغوبة» أو تُرفض','Gmail لا يسمح لخدمة خارجية بالإرسال باسم @gmail.com. الحل الدائم: دومين خاص (أي دومين رخيص) تضيفه في Brevo مع سجلات DKIM وSPF ثم تستعمل عنواناً مثل noreply@دومينك. أخبرني عندها لأغيّر العنوان في الكود.'));
  }
  const f=d.firebase||{};
  if(!d.secrets.firebase||f.why==='no_token')rows.push(dgRow('bad','تعذّر الحصول على صلاحية Firebase (FIREBASE_SERVICE_ACCOUNT)','الإعداد ناقص أو غير صالح — يتعطل معه إعادة تعيين كلمة المرور وحذف الحسابات وكل أعمال الخادم.'));
  else if(f.ok)rows.push(dgRow('ok','إنشاء روابط إعادة تعيين كلمة المرور يعمل'));
  else rows.push(dgRow('bad','Firebase رفض إنشاء رابط إعادة التعيين: '+esc(f.why||f.status),'غالباً حساب الخدمة بلا صلاحية: Google Cloud ← IAM ← حساب الخدمة ← أضف دور «Firebase Authentication Admin»، وتأكد أن Identity Toolkit API مفعّل.'));
  rows.push(d.secrets.telegram?dgRow('ok','تيليجرام مُعدّ (إشعار الطلبات الأساسي)'):dgRow('bad','تيليجرام غير مُعدّ','أضف TELEGRAM_BOT_TOKEN وTELEGRAM_CHAT_ID — بدونهما لا يستقبل الموقع طلبات.'));
  const ai=(d.ai&&d.ai.provider)||'none';
  rows.push(ai==='none'?dgRow('warn','مساعد الكتابة (الذكاء الاصطناعي) غير مُفعّل','اختياري: Cloudflare ← glitchq-proxy ← Settings ← Bindings ← Add ← Workers AI باسم AI، أو سرّ ANTHROPIC_API_KEY. ثم انشر الـWorker.'):dgRow('ok','مساعد الكتابة مُفعّل ('+(ai==='anthropic'?'Anthropic':'Workers AI')+') — جرّبه من تبويب النشرة'));
  const p=d.push||{};
  if(p.error)rows.push(dgRow('warn','تعذّر قراءة حالة الإشعارات'));
  else{
    if(!p.devices)rows.push(dgRow('bad','لا يوجد أي جوال مفعّل لاستقبال إشعارات الطلبات','افتح اللوحة من الجوال ← الإعدادات ← «تفعيل على هذا الجهاز». على iPhone: أضف اللوحة للشاشة الرئيسية أولاً ثم افتحها من الأيقونة.'));
    else rows.push(dgRow('ok','أجهزة الإشعارات المفعّلة: '+esc(p.devices)));
    if(p.last)rows.push(p.last.sent>0?dgRow('ok','آخر إشعار طلب أُرسل '+dgAgo(p.last.at)+' إلى '+esc(p.last.sent)+' من '+esc(p.last.devices)+' جهاز'):dgRow('bad','آخر إشعار ('+dgAgo(p.last.at)+') لم يصل لأي جهاز: '+esc(p.last.codes||''),'إن كان "no device enabled" ففعّل الإشعارات على جوالك. وإلا فالجهاز لم يعد صالحاً — أوقفه ثم فعّله من جديد.'));
  }
  const log=(d.mail||[]);
  const bad=log.filter(x=>!x.ok);
  rows.push(log.length?(bad.length?dgRow('warn','آخر '+log.length+' رسالة: '+bad.length+' فشلت (التفاصيل أدناه)'):dgRow('ok','آخر '+log.length+' رسالة سلّمها الخادم إلى Brevo بنجاح')):dgRow('warn','لا توجد رسائل مسجّلة بعد','أرسل إيميلاً تجريبياً بالزر أعلاه.'));
  let tbl='';
  if(log.length)tbl='<table class="dg-log"><tbody>'+log.map(x=>`<tr><td>${x.ok?'✅':'❌'}</td><td>${esc(DG_KIND[x.k]||x.k)}</td><td dir="ltr">${esc(x.to)}</td><td>${dgAgo(x.t)}</td><td dir="ltr" style="color:var(--dim)">${x.ok?'':esc(x.s)+' '+esc(x.e)}</td></tr>`).join('')+'</tbody></table>';
  return rows.join('')+tbl+'<p class="push-note" style="margin-top:8px">«سلّمها إلى Brevo» تعني أن Brevo قبلها؛ وصولها لصندوق الزبون (أو للرسائل غير المرغوبة) يتأكد منه الإيميل التجريبي.</p>';
}
async function diagRun(){
  const b=document.getElementById('diagRun'),box=document.getElementById('diagBody');if(b)b.disabled=true;box.innerHTML='<div class="push-note">جارٍ الفحص…</div>';
  const r=await adminWk('/admin/diag',{action:'run'});if(b)b.disabled=false;
  if(r.status===404||r.status===0||!r.data||r.data.error==='Not found'){box.innerHTML=dgRow('bad','الـWorker المنشور لا يعرف الفحص (نسخة أقدم من v19)','الصق ملف worker.js الجديد في Cloudflare ثم Deploy.');return;}
  if(!r.ok){box.innerHTML=dgRow('bad',r.status===429?'محاولات كثيرة — انتظر قليلاً':'تعذّر الفحص (رمز '+esc(r.status)+')');return;}
  box.innerHTML=diagHtml(r.data);
}
async function diagMail(){
  const b=document.getElementById('diagMail'),box=document.getElementById('diagBody');if(b)b.disabled=true;
  const r=await adminWk('/admin/diag',{action:'mailtest'});if(b)b.disabled=false;
  const d=r.data||{};
  if(r.status===429){aToast('انتظر 10 دقائق قبل تجربة أخرى','warn');return;}
  if(d.ok){aToast('أُرسل الإيميل التجريبي إلى '+(d.to||'بريدك')+' — افتحه، وإن لم تجده في الوارد فابحث في «الرسائل غير المرغوبة»','ok',9000);}
  else aToast('فشل الإرسال: '+(d.detail||('رمز '+r.status)),'err',9000);
  diagRun();
}

/* one tiny REAL call to the writing assistant: shows which model answered, or each model's own refusal reason */
async function diagAi(){
  const b=document.getElementById('diagAi'),box=document.getElementById('diagBody');if(b)b.disabled=true;
  box.innerHTML='<div class="push-note">جارٍ تجربة المساعد… (حتى نصف دقيقة)</div>';
  const r=await adminWk('/admin/diag',{action:'aitest'});if(b)b.disabled=false;
  const d=r.data||{};
  if(r.status===429){box.innerHTML=dgRow('warn','انتظر قليلاً قبل تجربة أخرى');return;}
  if(r.status===404||d.error==='Unknown action'){box.innerHTML=dgRow('bad','الـWorker المنشور أقدم من هذا الاختبار','الصق أحدث worker.js في Cloudflare ثم Deploy.');return;}
  if(r.status!==200){box.innerHTML=dgRow('bad','تعذّر الاختبار (رمز '+esc(r.status)+')');return;}   /* ok:false inside a 200 is the ANSWER (the assistant refused), not a transport error */
  if(d.none){box.innerHTML=dgRow('warn','المساعد غير مُفعّل','Cloudflare ← glitchq-proxy ← Settings ← Bindings ← Add ← Workers AI باسم AI، ثم Deploy.');return;}
  if(d.ok){box.innerHTML=dgRow('ok','المساعد يعمل ✔ ('+(d.provider==='anthropic'?'Anthropic':'Workers AI')+(d.model?' — '+esc(d.model):'')+')');return;}
  const tried=Array.isArray(d.tried)?d.tried:[];
  box.innerHTML=dgRow('bad',d.limit?'الحصة المجانية اليومية لـWorkers AI انتهت':'المساعد لا يستجيب',d.limit?'تتجدد عند 00:00 UTC (1 صباحاً بالجزائر). أو أضف ANTHROPIC_API_KEY للاستمرار الآن.':'جُرّبت النماذج التالية وكل منها رفض:')+
    (tried.length?'<table class="dg-log"><tbody>'+tried.map(t=>`<tr><td dir="ltr">${esc(t.model)}</td><td dir="ltr" style="color:var(--dim)">${esc(t.why)}</td></tr>`).join('')+'</tbody></table>':(d.why?'<div class="push-note" dir="ltr">'+esc(d.why)+'</div>':''));
}

/* «why does the reset mail not reach THIS address?» — asks Firebase and the one-inbox registry; explains the answer in plain Arabic */
function dgDate(ms){const d=new Date(Number(ms));return isNaN(d)?'—':d.toISOString().slice(0,10);}
async function diagWho(){
  const inp=document.getElementById('diagWhoEmail'),b=document.getElementById('diagWho'),box=document.getElementById('diagBody');
  const email=(inp&&inp.value||'').trim().toLowerCase();
  if(!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)){box.innerHTML=dgRow('warn','اكتب البريد كاملاً (مثال: name@gmail.com)');return;}
  if(b)b.disabled=true;box.innerHTML='<div class="push-note">جارٍ البحث…</div>';
  const r=await adminWk('/admin/diag',{action:'resetwho',email});if(b)b.disabled=false;
  const d=r.data||{};
  if(r.status===429){box.innerHTML=dgRow('warn','محاولات كثيرة — انتظر قليلاً');return;}
  if(r.status===404||d.error==='Unknown action'){box.innerHTML=dgRow('bad','الـWorker المنشور أقدم من هذه الأداة','الصق أحدث worker.js في Cloudflare ثم Deploy.');return;}
  if(!r.ok||!d.ok){box.innerHTML=dgRow('bad',d.failedAt==='token'?'الـWorker لا يحصل على إذن Google (FIREBASE_SERVICE_ACCOUNT)':'تعذّر البحث (رمز '+esc(r.status)+')');return;}
  const L=d.lookup||{},reg=d.registry,RL=d.registryLookup||null,rows=[];
  const prov=x=>(x.providers||[]).map(p=>p==='password'?'بريد وكلمة مرور':p==='google.com'?'Google':p).join('، ')||'—';
  const showAcc=(x,t)=>{
    rows.push(dgRow('ok',t+' <span dir="ltr">'+esc(x.email||email)+'</span>','طريقة الدخول: '+esc(prov(x))+' · '+(x.verified?'البريد مؤكَّد':'البريد غير مؤكَّد')+(x.created?' · أُنشئ: '+dgDate(x.created):'')+(x.lastLogin?' · آخر دخول: '+dgDate(x.lastLogin):'')));
    if(x.disabled)rows.push(dgRow('bad','الحساب معطَّل في Firebase','فعّله من Firebase ← Authentication ← Users، وإلا لن تعمل إعادة التعيين.'));
    if(!(x.providers||[]).includes('password'))rows.push(dgRow('warn','هذا الحساب لا يملك كلمة مرور (دخوله عبر '+esc(prov(x))+')','الزبون يدخل بالطريقة نفسها بدل إعادة التعيين.'));
  };
  if(L.ok===false)rows.push(dgRow('bad','تعذّر سؤال Firebase عن العنوان ('+esc(L.why||L.status)+')','تحقق من صلاحيات حساب الخدمة (Firebase Authentication Admin).'));
  else if(L.exists)showAcc(Object.assign({email},L),'يوجد حساب بهذا الكتابة بالضبط:');
  else rows.push(dgRow('bad','لا يوجد حساب في Firebase بهذه الكتابة بالضبط','هذا هو السبب المعتاد لعدم وصول رابط إعادة التعيين: الزبون سجّل بكتابة أخرى أو لم يُنشئ حساباً.'));
  if(reg&&reg.email&&reg.email!==email){
    rows.push(dgRow('warn','سُجّل هذا الصندوق بالكتابة: <span dir="ltr">'+esc(reg.email)+'</span>','الـWorker الجديد يرسل الرابط تلقائياً إلى هذه الكتابة عندما يكتب الزبون الكتابة الأخرى لنفس صندوق Gmail.'));
    if(RL&&RL.ok!==false&&RL.exists)showAcc(Object.assign({email:reg.email},RL),'الحساب موجود بالكتابة المسجّلة:');
    else if(RL&&RL.ok!==false)rows.push(dgRow('bad','لا حساب بالكتابة المسجّلة أيضاً','قد يكون الحساب حُذف.'));
  }else if(!reg&&!L.exists)rows.push(dgRow('warn','لا أثر لهذا الصندوق في سجلّ «صندوق واحد = حساب»','إما لم يسجّل أحد به، أو حساب قديم لم يدخل منذ التحديث.'));
  rows.push(d.profile?dgRow('ok','يوجد ملف زبون (users) لهذا الحساب'):dgRow('warn','لا يوجد ملف زبون في قاعدة البيانات لهذا العنوان'));
  box.innerHTML=rows.join('');
}

/* the REAL «forgot password» chain (Google permission → Firebase link → branded mail) sent to the owner's own address; says which step fails */
async function diagReset(){
  const b=document.getElementById('diagReset');if(b)b.disabled=true;
  const r=await adminWk('/admin/diag',{action:'resettest'});if(b)b.disabled=false;
  const d=r.data||{};
  if(r.status===429){aToast('انتظر 10 دقائق قبل تجربة أخرى','warn');return;}
  if(r.status===404||d.error==='Unknown action'){aToast('الـWorker المنشور أقدم من هذا الاختبار — الصق أحدث worker.js','err',9000);return;}
  if(d.ok)aToast('نجحت السلسلة كلها وأُرسل إيميل إعادة تعيين حقيقي إلى '+(d.to||'بريدك')+' — افتحه (وتفقّد «غير المرغوبة»)','ok',10000);
  else{
    const st=d.steps||{};
    const why={token:'الـWorker لا يحصل على إذن Google: تحقق من السر FIREBASE_SERVICE_ACCOUNT في Cloudflare',
      firebase:'Firebase رفض إنشاء الرابط ('+((st.firebase&&st.firebase.why)||'؟')+'): تأكد من صلاحيات حساب الخدمة (Firebase Authentication Admin)',
      brevo:'Brevo رفض الإرسال ('+((st.brevo&&(st.brevo.status+' '+st.brevo.why))||'؟')+')'}[d.failedAt]||('رمز '+r.status);
    aToast('فشلت السلسلة عند: '+why,'err',14000);
  }
  diagRun();
}


/* ══ POINTS UNDER REVIEW ══
   While the points system is paused, what customers earn is held in users/{uid}.pend* (worker.js pendFields / admin.js pendMerge).
   Here the owner reads it, cancels a doubtful one, or credits everything at once (the Worker also credits each customer on his next visit). */
const PEND_KIND={streak:'تسجيل يومي',spin:'عجلة',order:'طلب مُسلَّم',ref:'دعوة صديق'};
let pendRows=[];
async function ecoLoadPending(){
  const box=document.getElementById('ecoPend'),cnt=document.getElementById('ecoPendCount'),btn=document.getElementById('ecoPendSettle'),msg=document.getElementById('ecoPendMsg');if(!box)return;
  let paused=false;try{const m=await db.collection('settings').doc('maintenance').get();paused=m.exists&&m.data().pointsOff===true;}catch(_){}
  try{
    const snap=await db.collection('users').where('pendPts','>',0).limit(100).get();
    pendRows=snap.docs.map(d=>({id:d.id,...d.data()})).sort((a,b)=>(b.pendPts||0)-(a.pendPts||0));
  }catch(e){box.innerHTML='<div class="adm-card" style="border-color:var(--red)">تعذّرت قراءة النقاط المعلّقة: '+esc(errCode(e))+'</div>';return;}
  const total=pendRows.reduce((s,r)=>s+(Number(r.pendPts)||0),0);
  if(cnt){cnt.textContent=pendRows.length;cnt.style.display=pendRows.length?'':'none';}
  if(btn){btn.disabled=!pendRows.length||paused;btn.title=paused?'أعد تشغيل نظام النقاط أولاً':'';}
  if(msg)msg.textContent=pendRows.length?(paused?'النظام متوقف الآن: سيُعتمد المعلّق عند إعادة التشغيل.':'النظام يعمل: اضغط لاعتماد المعلّق فوراً، أو سيُعتمد لكل زبون عند زيارته.'):'';
  if(!pendRows.length){box.innerHTML='<div class="adm-card" style="color:var(--mid)">لا توجد نقاط قيد المراجعة'+(paused?' حتى الآن.':'.')+'</div>';return;}
  const when=t=>{try{return new Date(t).toLocaleDateString('ar',{day:'numeric',month:'short'});}catch(_){return '';}};
  box.innerHTML=`<div class="adm-card" style="border-color:rgba(255,190,70,.4)"><b>${total.toLocaleString('en-US')}</b> نقطة قيد المراجعة عند <b>${pendRows.length}</b> زبون</div>`+pendRows.map(r=>{
    const log=(Array.isArray(r.pendLog)?r.pendLog:[]).slice(-6).reverse().map(x=>`${esc(PEND_KIND[x.k]||x.k)} +${Number(x.pts)||0} <span style="opacity:.6">(${esc(when(x.at))})</span>`).join(' · ');
    return `<div class="adm-card"><div class="adm-card-title">${esc(r.name||((r.firstName||'')+' '+(r.lastName||'')).trim()||'—')} <span style="opacity:.7;font-weight:400">${esc(r.email||'')}</span></div>
      <div class="adm-card-sub">قيد المراجعة: <b>${(Number(r.pendPts)||0).toLocaleString('en-US')}</b> نقطة · رصيده الحالي ${(Number(r.points)||0).toLocaleString('en-US')}</div>
      <div class="adm-card-sub" style="margin-top:4px">${log||'—'}</div>
      <div style="margin-top:8px"><button class="btn btn-o btn-sm" data-void="${esc(r.id)}" onclick="ecoPendVoid(this.dataset.void)"><i class="fa-solid fa-ban"></i> إلغاء نقاطه المعلّقة</button></div></div>`;}).join('');
}
async function ecoPendVoid(uid){
  const r=pendRows.find(x=>x.id===uid);if(!r)return;
  if(!confirm('إلغاء '+(Number(r.pendPts)||0)+' نقطة قيد المراجعة لهذا الزبون؟ لن تُضاف لرصيده ولا يمكن التراجع.'))return;
  try{await db.collection('users').doc(uid).update({pendPts:0,pendPool:0,pendRefPts:0,pendLog:[]});aToast('أُلغيت النقاط المعلّقة','ok');}
  catch(e){aToast('تعذّر الإلغاء: '+errCode(e),'err');}
  ecoLoadPending();
}
async function ecoPendSettleAll(quiet){
  const btn=document.getElementById('ecoPendSettle'),msg=document.getElementById('ecoPendMsg');if(btn)btn.disabled=true;
  let n=0,pts=0;
  try{
    for(let i=0;i<40;i++){
      const r=await adminWk('/admin/points-settle',{});const d=r.data||{};
      if(r.status===404){if(!quiet)aToast('الـWorker المنشور أقدم من هذه الميزة — الصق أحدث worker.js','err',9000);break;}
      if(d.reason==='paused'){if(!quiet)aToast('نظام النقاط متوقف — أعد تشغيله أولاً (قد يلزم 15 ثانية ليصل التغيير للـWorker)','warn',7000);break;}
      if(!d.ok){if(!quiet)aToast('تعذّر الاعتماد (رمز '+r.status+')','err');break;}
      n+=d.settled||0;pts+=d.pts||0;if(msg)msg.textContent='اعتُمد '+n+' زبون…';
      if(!d.more)break;
    }
    if(n&&!quiet)aToast('اعتُمدت '+pts.toLocaleString('en-US')+' نقطة لـ '+n+' زبون','ok');
  }catch(e){if(!quiet)aToast('تعذّر الاعتماد: '+errCode(e),'err');}
  ecoLoadPending();
}

/* ══ QUICK SWITCHES (top of the Dashboard) ══
   Maintenance and "pause points & rewards" are the same two fields of settings/maintenance as in Settings (the Worker and the store already obey them);
   this is just a door that is impossible to miss. The third tile says, in plain words, whether THIS phone/computer will get an order alert when the panel is closed. */
async function qsLoad(){
  let m={};
  try{const d=await db.collection('settings').doc('maintenance').get();m=d.exists?d.data():{};}catch(e){m=null;}
  const mt=document.getElementById('qsMaint'),pt=document.getElementById('qsPts');if(!mt||!pt)return;
  const set=(tile,st,cls,txt)=>{document.getElementById(tile).className='qs-tile '+cls;document.getElementById(st).textContent=txt;};
  if(m===null){set('qsMaintTile','qsMaintSt','bad','تعذّرت القراءة — تحقق من الاتصال وقواعد Firestore');set('qsPtsTile','qsPtsSt','bad','تعذّرت القراءة');mt.disabled=pt.disabled=true;}
  else{
    mt.disabled=pt.disabled=false;
    mt.checked=m.active===true;pt.checked=m.pointsOff!==true;   /* the switch reads "on = the points system is RUNNING" */
    set('qsMaintTile','qsMaintSt',m.active===true?'warn':'on',m.active===true?'الموقع متوقف عن الزوار الآن':'الموقع يعمل ومتاح للجميع');
    set('qsPtsTile','qsPtsSt',m.pointsOff===true?'warn':'on',m.pointsOff===true?'متوقف مؤقتاً: لا نقاط ولا مكافآت ولا عجلة ولا استبدال':'يعمل: النقاط والمكافآت تُمنح وتُستبدل');
  }
  try{qsPushState();}catch(e){}
}
async function qsMaint(){
  const on=document.getElementById('qsMaint').checked,el=document.getElementById('maintenanceMode');
  if(on&&!confirm('تفعيل وضع الصيانة؟ سيرى الزوار صفحة الصيانة بدل المتجر حتى تطفئه.')){document.getElementById('qsMaint').checked=false;return;}
  if(el)el.checked=on;
  try{await db.collection('settings').doc('maintenance').set({active:on},{merge:true});aToast(on?'وضع الصيانة مفعّل':'الموقع متاح','ok');}
  catch(e){aToast('تعذّر الحفظ: '+errCode(e),'err');}
  qsLoad();
}
async function qsPts(){
  const run=document.getElementById('qsPts').checked,off=!run;
  if(off&&!confirm('إيقاف نظام النقاط؟\n• يختفي كل شيء عن النقاط من الموقع (القوائم، العجلة، المهام، المكافآت، لوحة الصدارة).\n• ما يكسبه الزبائن أثناء الإيقاف يُسجَّل «قيد المراجعة» ولا يظهر لهم، ويُعتمد عند إعادة التشغيل.\n• لا استبدال مكافآت حتى تعيد التشغيل.'))
    {document.getElementById('qsPts').checked=true;return;}
  const el=document.getElementById('pointsOffMode');if(el)el.checked=off;
  try{await db.collection('settings').doc('maintenance').set({pointsOff:off},{merge:true});aToast(off?'تم إيقاف نظام النقاط وإخفاؤه من الموقع':'تم تشغيل نظام النقاط — يُعتمد المعلّق تلقائياً','ok');
    if(!off)setTimeout(()=>{ecoPendSettleAll(true);},17000);}   /* the Worker caches the switch for 15 s: credit everything held once it has seen the change */
  catch(e){aToast('تعذّر الحفظ: '+errCode(e),'err');}
  qsLoad();
}
async function qsPushState(){
  const tile=document.getElementById('qsPushTile'),st=document.getElementById('qsPushSt'),b=document.getElementById('qsPushBtn');if(!tile)return;
  const set=(cls,txt,btn)=>{tile.className='qs-tile '+cls;st.textContent=txt;b.style.display=btn?'':'none';if(btn)b.textContent=btn;};
  const ios=/iPhone|iPad|iPod/.test(navigator.userAgent),standalone=(window.matchMedia&&matchMedia('(display-mode: standalone)').matches)||navigator.standalone===true;
  if(!PUSH_OK){set('bad',ios&&!standalone?'على iPhone: افتح اللوحة في Safari ← مشاركة ← «إضافة إلى الشاشة الرئيسية» ثم افتح الأيقونة الجديدة وفعّل الإشعارات.':'هذا المتصفح لا يدعم الإشعارات. استخدم Chrome أو Safari (مثبّتاً على الشاشة الرئيسية).','');return;}
  if(Notification.permission==='denied'){set('bad','الإشعارات محظورة لهذا الموقع: اضغط القفل بجانب العنوان واسمح بها ثم أعد تحميل الصفحة.','');return;}
  const here=await pushLocalSub();
  if(!here){set('warn','غير مفعّلة على هذا الجهاز — لن تصلك الطلبات وأنت خارج اللوحة.','تفعيل الآن');return;}
  set('on','مفعّلة على هذا الجهاز: يصلك إشعار بكل طلب حتى والمتصفح مغلق.','');
}
async function qsPushGo(){await pushEnable();qsPushState();}
