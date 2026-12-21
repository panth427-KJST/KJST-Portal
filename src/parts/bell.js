
/* ===== กระดิ่งประกาศสำคัญ (ไม่ต้องลงชื่อเข้าใช้ · กดรับทราบจำไว้ในเครื่องนี้) ===== */
const NOTICE_SNAPSHOT = __NOTICES__;
const NB = {list:[], src:"", ac:null, rang:false, pendingSound:false};
const nbAck = (()=>{try{return JSON.parse(store.get("kjst.notice.ack")||"{}")||{}}catch(e){return {}}})();
const nbSaveAck = ()=>{const ks=Object.keys(nbAck).sort((a,b)=>nbAck[a]<nbAck[b]?1:-1).slice(0,300);const o={};ks.forEach(k=>o[k]=nbAck[k]);store.set("kjst.notice.ack",JSON.stringify(o))};
const nbIds = (()=>{try{return JSON.parse(store.get("kjst.notice.ids")||"{}")||{}}catch(e){return {}}})();   // รหัสแฮชนักเรียนที่รับทราบแล้ว (ไม่ใช่ข้อมูลส่วนตัว)
const nbNew = n=>Array.isArray(n.ids)&&nbAck[n.key]?n.ids.filter(h=>!(nbIds[n.key]||[]).includes(h)).length:0;
const nbMarkAck = (n,t)=>{nbAck[n.key]=t;if(Array.isArray(n.ids)){nbIds[n.key]=n.ids.slice(0,500);const o={};Object.keys(nbIds).filter(k=>nbAck[k]).slice(-20).forEach(k=>o[k]=nbIds[k]);store.set("kjst.notice.ids",JSON.stringify(o))}};
const nbMuted = ()=>store.get("kjst.notice.mute")==="1";
const nbOpen = n=>!!n.key && (!nbAck[n.key] || nbNew(n)>0);
const NB_LV = {urgent:"ด่วน",imp:"สำคัญ",info:"ทั่วไป"};
const nbWhen = s=>{const m=String(s||"").match(/^(\d{4})-(\d\d)-(\d\d)(?: (\d\d:\d\d))?/);if(!m)return "";const d=new Date(+m[1],m[2]-1,+m[3]);return `${d.getDate()} ${TH_M[d.getMonth()]} ${String(thYear(d)).slice(2)}${m[4]?" "+m[4]+" น.":""}`};

function nbData(d){
  if(!d||d.type!=="ATT_LOW")return "";
  const max=Math.max(1,...d.by.map(x=>x[1]));
  return `<div class="nb-big"><b>${Number(d.low)||0}</b><span>คน จากนักเรียน ${(Number(d.total)||0).toLocaleString("th-TH")} คน (เกณฑ์ร้อยละ ${esc(d.th)})</span></div>
   <div class="nb-bars">${d.by.map(([g,n])=>`<div class="nb-bar"><span>${esc(g)}</span>${n?`<i style="width:${Math.max(4,n/max*100)}%"></i>`:'<i class="z"></i>'}<span>${Number(n)||0}</span></div>`).join("")}</div>
   ${d.cls&&d.cls.length?`<div class="nb-chips">${d.cls.map(([c,n])=>`<b>${esc(c)} · ${Number(n)||0}</b>`).join("")}</div>`:""}`;
}
function nbRender(){
  const open=NB.list.filter(nbOpen).length;
  const cnt=$("#nbCnt"); cnt.textContent=open>99?"99+":open; cnt.hidden=!open;
  $("#nbBtn").setAttribute("aria-label",open?`ประกาศสำคัญ ยังไม่รับทราบ ${open} รายการ`:"ประกาศสำคัญ");
  $("#nbAll").hidden=!open;
  $("#nbList").innerHTML=NB.list.length?NB.list.map(n=>{
    const fresh=nbNew(n), done=n.key&&nbAck[n.key]&&!fresh;
    const tags=[NB_LV[n.lv]||"ประกาศ"].concat(n.data?["อัปเดตอัตโนมัติ"]:[]).concat(n.cond==="repeat"?[{daily:"เตือนทุกวัน",weekly:"เตือนทุกสัปดาห์",change:"เตือนเมื่อมีนักเรียนเพิ่ม"}[n.repeat]||"เตือนซ้ำ"]:[]);
    const meta=[n.data&&n.data.at?`ข้อมูล ณ ${nbWhen(n.data.at)}`:"",n.end?`แสดงถึง ${nbWhen(n.end)}`:"",done?`รับทราบแล้ว ${nbWhen(nbAck[n.key])}`:""].filter(Boolean).join(" · ");
    return `<div class="nb-it ${esc(n.lv)}${done?" done":""}"><div class="nb-tags">${tags.map(t=>`<span>${esc(t)}</span>`).join("")}</div>
      <h4>${esc(n.t)}</h4>${fresh?`<div class="nb-new">มีนักเรียนเพิ่มเข้ามา ${fresh} คน นับจากที่รับทราบครั้งก่อน</div>`:""}${nbData(n.data)}${n.b?`<p>${esc(n.b)}</p>`:""}
      <div class="nb-acts">${n.link?`<a href="${esc(n.link)}" target="_blank" rel="noopener">${esc(n.lt||"เปิดลิงก์")} <svg width="14" height="14"><use href="#i-ext"/></svg></a>`:""}${n.key?`<button type="button" data-ack="${esc(n.key)}"${done?" disabled":""}>${done?"รับทราบแล้ว ✓":"รับทราบ"}</button>`:""}</div>
      ${meta?`<div class="nb-meta">${esc(meta)}</div>`:""}</div>`;
  }).join(""):`<div class="nb-empty">ไม่มีประกาศในขณะนี้</div>`;
  $("#nbMute").checked=nbMuted();
}
function nbDing(c,at){[[1318,.30],[1976,.11],[2637,.05]].forEach(([f,g])=>{const o=c.createOscillator(),v=c.createGain();o.type="sine";o.frequency.value=f;v.gain.setValueAtTime(0,at);v.gain.linearRampToValueAtTime(g,at+.01);v.gain.exponentialRampToValueAtTime(.0001,at+.9);o.connect(v).connect(c.destination);o.start(at);o.stop(at+1)})}
function nbSound(){
  if(nbMuted())return true;
  try{
    NB.ac=NB.ac||new (window.AudioContext||window.webkitAudioContext)();
    if(NB.ac.state!=="running"){NB.ac.resume().catch(()=>{});if(NB.ac.state!=="running")return false}
    const t=NB.ac.currentTime+.35;for(let i=0;i<3;i++){nbDing(NB.ac,t+i*1.1);nbDing(NB.ac,t+i*1.1+.18)}
    return true;
  }catch(e){return true}
}
function nbShake(){const b=$("#nbBtn");b.classList.remove("ring");void b.offsetWidth;b.classList.add("ring")}
function nbRing(){
  if(NB.rang||!NB.list.some(n=>nbOpen(n)&&n.ring))return;
  NB.rang=true; nbShake();
  // เบราว์เซอร์ส่วนใหญ่ไม่ให้เล่นเสียงก่อนผู้ใช้แตะหน้าจอ → เล่นเสียง (พร้อมสั่นอีกครั้ง) เมื่อแตะ/กดครั้งแรก
  if(!nbSound()&&!NB.pendingSound){
    NB.pendingSound=true;
    const go=e=>{["pointerdown","keydown"].forEach(x=>removeEventListener(x,go,true));NB.pendingSound=false;
      if(e&&e.target&&e.target.closest&&e.target.closest("#nb"))return;   // ผู้ใช้กดกระดิ่งเอง ไม่ต้องดังซ้ำ
      if(NB.list.some(n=>nbOpen(n)&&n.ring)&&nbSound())nbShake()};
    ["pointerdown","keydown"].forEach(x=>addEventListener(x,go,true));
  }
}
function nbLoad(d,src){
  if(!d||!Array.isArray(d.notices))return false;
  NB.list=d.notices.filter(n=>n&&n.id&&n.t); NB.src=src; nbRender(); nbRing(); return true;
}
function nbToggle(show){const p=$("#nbPanel");show=show==null?p.hidden:show;p.hidden=!show;$("#nbBtn").setAttribute("aria-expanded",String(show))}
$("#nbBtn").addEventListener("click",e=>{e.stopPropagation();nbToggle()});
document.addEventListener("click",e=>{if(!$("#nbPanel").hidden&&!e.target.closest("#nb"))nbToggle(false)});
document.addEventListener("keydown",e=>{if(e.key==="Escape"&&!$("#nbPanel").hidden){nbToggle(false);$("#nbBtn").focus()}});
const nbNow=()=>{const d=new Date();return `${iso(d)} ${String(d.getHours()).padStart(2,"0")}:${String(d.getMinutes()).padStart(2,"0")}`};
$("#nbList").addEventListener("click",e=>{const b=e.target.closest("[data-ack]");if(!b)return;const n=NB.list.find(x=>x.key===b.dataset.ack);if(n)nbMarkAck(n,nbNow());nbSaveAck();nbRender()});
$("#nbAll").addEventListener("click",()=>{const t=nbNow();NB.list.forEach(n=>{if(nbOpen(n))nbMarkAck(n,t)});nbSaveAck();nbRender()});
$("#nbMute").addEventListener("change",e=>store.set("kjst.notice.mute",e.target.checked?"1":"0"));
(function(){
  const snap=()=>{if(!NB.src)nbLoad(NOTICE_SNAPSHOT,"snapshot")};
  if(CONFIG.API_URL && /^https:\/\//.test(CONFIG.API_URL)){
    const timer=setTimeout(snap,6000);   // ระบบสดตอบช้า → ใช้ข้อมูลชุดที่บันทึกไว้ก่อน
    fetch(CONFIG.API_URL+(CONFIG.API_URL.includes("?")?"&":"?")+"action=notices",{redirect:"follow"})
     .then(r=>{if(!r.ok)throw new Error(r.status);return r.json()})
     .then(d=>{clearTimeout(timer);if(!d||!Array.isArray(d.notices))throw new Error("old api");if(NB.src==="snapshot"){NB.list=d.notices;NB.src="live";nbRender();nbRing()}else nbLoad(d,"live")})
     .catch(()=>{clearTimeout(timer);snap()});
  } else snap();
})();
