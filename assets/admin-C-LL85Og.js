import{I as B,m as P,S as J,O as V,c as K,W as q,P as Q,v as X,G as I,R as T,t as Z}from"./play-BKGmw2c3.js";const D=["COMMON","UNCOMMON","RARE","EPIC","LEGENDARY"],a=t=>document.querySelector(t),n=t=>t.replace(/[&<>"']/g,e=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"})[e]),p=t=>t.charAt(0)+t.slice(1).toLowerCase(),H=t=>t&&T[t]?`<span class="chip" style="--c:${T[t]}">${p(t)}</span>`:"",Y=t=>`<span class="chip st-${n(t)}">${n(t)}</span>`,j=t=>new Date(t).toLocaleString(void 0,{dateStyle:"medium",timeStyle:"short"}),y={get:t=>{try{return sessionStorage.getItem(t)??""}catch{return""}},set:(t,e)=>{try{sessionStorage.setItem(t,e)}catch{}},del:t=>{try{sessionStorage.removeItem(t)}catch{}}},tt="http://localhost:8787".trim();let v=y.get("earthforge-admin:token"),k=y.get("earthforge-admin:api")||tt;const W=a("#app");W.classList.add("admin");W.innerHTML=`
<header class="top">
  <div class="brand">${P()}<span class="brand-name">Adventure Builder</span></div>
  <span class="top-title">Review</span>
  <div class="top-actions">
    <button id="btn-refresh" type="button" class="quiet">Refresh</button>
    <button id="btn-signout" type="button" class="quiet">Sign out</button>
    <button id="btn-test" type="button" class="primary" disabled>${B.play}Test it</button>
  </div>
</header>
<aside class="left">
  <div class="filters">
    <label class="field"><span>Rarity</span><select id="f-rarity"><option value="">All</option>${D.map(t=>`<option value="${t}">${p(t)}</option>`).join("")}</select></label>
    <label class="field"><span>Status</span><select id="f-status"><option value="">All</option><option value="new">New</option><option value="approved">Approved</option><option value="rejected">Rejected</option></select></label>
  </div>
  <ul id="subs" class="subs"></ul>
</aside>
<main class="view" id="view"></main>
<aside class="right"><div id="detail" class="panel"></div></aside>
<footer class="bottom">
  <div class="cut"><label for="cut">Layer</label><input id="cut" type="range" step="1" disabled><span id="cut-val" class="mono"></span></div>
  <span class="hint">Orbit with the left mouse button, pan with the middle, zoom with the wheel.</span>
</footer>
<div id="login" class="start" hidden></div>
<div id="toast" class="toast" role="status" aria-live="polite"></div>
`;const r=new J(a("#view")),h=new V(r.camera,r.renderer.domElement);h.enableDamping=!0;h.dampingFactor=.15;h.zoomToCursor=!0;let A=[],c=null,d=null,f=null,b=!1,u=null;function et(t){const e=a("#toast");e.textContent=t,e.classList.add("show"),clearTimeout(e._t),e._t=window.setTimeout(()=>e.classList.remove("show"),2200)}class C extends Error{}async function O(t,e={}){let s;try{s=await fetch(k.replace(/\/+$/,"")+t,{method:e.method??"GET",headers:{Authorization:`Bearer ${v}`,...e.body!==void 0?{"Content-Type":"application/json"}:{}},body:e.body===void 0?void 0:JSON.stringify(e.body)})}catch{throw new Error(`Could not reach ${k}. Is the server running, and is this page's origin allowed?`)}const i=await s.json().catch(()=>({}));if(s.status===401)throw new C("That token was not accepted.");if(!s.ok)throw Object.assign(new Error(i.error??`The server answered ${s.status}.`),{data:i});return i}function st(){const t=new URLSearchParams,e=a("#f-rarity").value,s=a("#f-status").value;e&&t.set("rarity",e),s&&t.set("status",s);const i=t.toString();return i?`?${i}`:""}function R(t=""){U();const e=a("#login");e.hidden=!1,e.innerHTML=`
  <div class="start-card login-card">
    <div class="start-head">${P(40)}<div><h1>Review adventures</h1><p class="lead">Sign in with the admin token. It is kept in this tab only and forgotten when you close it.</p></div></div>
    <form id="login-form">
      <label class="field"><span>Server address</span><input id="l-api" type="url" required value="${n(k)}" autocomplete="off"></label>
      <label class="field"><span>Admin token</span><input id="l-token" type="password" required autocomplete="off" autofocus></label>
      ${t?`<p class="msg bad" role="alert">${n(t)}</p>`:""}
      <div class="row"><button type="submit" class="primary">Sign in</button></div>
    </form>
  </div>`,a("#login-form").onsubmit=async s=>{s.preventDefault(),k=a("#l-api").value.trim(),v=a("#l-token").value,y.set("earthforge-admin:api",k),y.set("earthforge-admin:token",v),e.hidden=!0,await $()}}function at(){v="",y.del("earthforge-admin:token"),A=[],c=null,L(),g(),M(),R()}async function $(){try{A=(await O("/api/admin/submissions"+st())).items}catch(t){if(t instanceof C){v="",y.del("earthforge-admin:token"),R(t.message);return}A=[],a("#subs").innerHTML=`<li class="empty">${n(t.message)}</li>`;return}L()}function L(){const t=a("#subs");if(!A.length){t.innerHTML=`<li class="empty">${v?"No submissions match.":""}</li>`;return}t.innerHTML=A.map(e=>`<li><button type="button" data-id="${n(e.id)}" aria-current="${c?.meta.id===e.id}">
    <span class="nm">${n(e.name)}</span><span class="by">by ${n(e.author)} · ${n(j(e.receivedAt))}</span>
    <span class="line">${H(e.submittedRarity)}${Y(e.status)}${e.status==="approved"&&e.rarity&&e.rarity!==e.submittedRarity?`<span class="muted mono">as ${n(p(e.rarity))}</span>`:""}</span></button></li>`).join("")}async function nt(t){U(),u=null;try{const e=await O(`/api/admin/submissions/${encodeURIComponent(t)}`);let s=e.adventure,i=null,o="";try{K(s),i=q.fromCells(s.plate,s.blocks)}catch(m){o=m.message,s=null}c={meta:e.meta,adv:s,world:i,report:e.report,error:o}}catch(e){if(e instanceof C){R(e.message);return}et(e.message);return}L(),g(),ot()}function M(){r.rebuild(new q({preset:"",ring:[12,12],opening:[4,4],depth:4,height:1,ground:""}),null),r.showMobs([],null),r.showChest(null,"COMMON",!1),a("#btn-test").toggleAttribute("disabled",!0),a("#cut").disabled=!0,a("#cut-val").textContent=""}function E(){const t=c;r.rebuild(t.world,d,d!==null&&d<0?0:.35),r.showMobs(t.adv.mobs,d);const e=t.adv.rules.some(s=>s.then.some(i=>"chest"in i));r.showChest(t.adv.chest&&(d===null||t.adv.chest.pos[1]<=d)?t.adv.chest.pos:null,t.adv.meta.rarity,e)}function ot(){const t=c;if(!t?.adv||!t.world){M();return}d=null;const e=a("#cut");e.disabled=!1,e.min=String(t.world.minY),e.max=String(t.world.maxY),e.value=String(t.world.maxY),a("#cut-val").textContent="all",a("#btn-test").toggleAttribute("disabled",!t.adv.chest),E();const s=Math.max(t.world.W,t.world.D);r.camera.position.set(s*1.1,s*.9+4,s*1.3),h.target.set(0,-2,0),h.update()}function it(){const t=c;f||!t?.adv||!t.world||!t.adv.chest||(document.body.classList.add("playing"),h.enabled=!1,f=new Q(r,t.adv,t.world,a("#view"),()=>{f=null,document.body.classList.remove("playing"),h.enabled=!0,E()}))}function U(){f&&f.stop()}function g(){const t=a("#detail"),e=c;if(!e){t.innerHTML='<p class="pending">Pick a submission on the left.</p>';return}const s=e.meta,[i,o]=s.plate.ring,[m,G]=s.plate.opening,S=e.adv&&e.world?X(e.adv,e.world):[],x=S.filter(l=>l.level==="error").length,_=S.map(l=>`<li class="${l.level}">${l.level==="error"?I.alert:I.eye}<span>${n(l.text)}</span></li>`).join(""),z=s.rarity??s.submittedRarity,w=e.report;t.innerHTML=`
  <section class="detail-head">
    <h2>${n(s.name)}</h2>
    <div class="line chips">${H(s.submittedRarity)}${Y(s.status)}</div>
    <dl class="facts">
      <dt>Author</dt><dd>${n(s.author)}</dd>
      <dt>Received</dt><dd>${n(j(s.receivedAt))}</dd>
      <dt>Submitted as</dt><dd>${n(p(s.submittedRarity))}</dd>
      <dt>Plate</dt><dd>${i}×${o}, hole ${m}×${G}</dd>
      ${s.status==="approved"?`<dt>Approved as</dt><dd>${n(p(s.rarity??s.submittedRarity))}</dd><dt>Pulled home</dt><dd>${s.pulledAt?n(j(s.pulledAt)):"not yet"}</dd>`:""}
      ${s.status==="rejected"?`<dt>Note sent</dt><dd>${n(s.note)}</dd>`:""}
    </dl>
    ${e.adv?.meta.description?`<p class="desc">${n(e.adv.meta.description)}</p>`:""}
  </section>
  ${e.error?`<p class="msg bad" role="alert">This file does not load in the viewer: ${n(e.error)}</p>`:""}
  <section><h3>Checks</h3>
    ${e.adv?x?`<p class="muted">${x} thing${x===1?"":"s"} the author should fix.</p>`:`<p class="muted">${S.length?"Nothing blocking, a few notes.":"Everything checks out."}</p>`:""}
    ${S.length?`<ul class="issues">${_}</ul>`:""}
  </section>
  <section class="decision"><h3>Decision</h3>
    <div class="field"><span>Rarity to approve as</span><div class="rarity-pick">${D.map(l=>`<label style="--c:${T[l]}"><input type="radio" name="rarity" value="${l}" ${l===z?"checked":""}><span>${p(l)}</span></label>`).join("")}</div></div>
    <div class="row"><button type="button" id="approve" class="primary" ${b?"disabled":""}>Approve</button></div>
    <label class="field"><span>Or reject, with a short note to the author</span><textarea id="note" maxlength="500" placeholder="What to change before sending it again">${s.status==="rejected"?n(s.note):""}</textarea></label>
    <div class="row"><button type="button" id="reject" ${b?"disabled":""}>Reject</button></div>
    ${u?`<p class="msg ${u.kind}" role="status">${n(u.text)}</p>`:""}
  </section>
  ${w?`<section><h3>Converter</h3><pre class="code">${n(w.ok?w.stdout:w.stderr||w.stdout)}</pre></section>`:""}
  ${e.adv?`<details><summary>What the server gets</summary><pre class="code">${n(JSON.stringify(Z(e.adv,"<template id>",0),null,2))}</pre><p class="muted">Heights are from the ground (0). The converter adds the plate's real height.</p></details>`:""}`,a("#approve").onclick=()=>N("approve"),a("#reject").onclick=()=>N("reject")}async function N(t){const e=c;if(!e||b)return;const s=e.meta.id;let i;if(t==="approve")i={rarity:document.querySelector("input[name=rarity]:checked")?.value};else{const o=a("#note").value.trim();if(!o){u={kind:"bad",text:"Write a short note to the author first."},g();return}i={note:o}}b=!0,u={kind:"ok",text:t==="approve"?"Approving...":"Rejecting..."},g();try{const o=await O(`/api/admin/submissions/${encodeURIComponent(s)}/${t}`,{method:"POST",body:i});e.meta=o.meta,o.report&&(e.report=o.report),u=t==="approve"?{kind:"ok",text:o.report?`Approved as ${p(o.meta.rarity)} and staged for the next round.`:`Approved as ${p(o.meta.rarity)}. Pull it on the home machine to convert it.`}:{kind:"ok",text:"Rejected. The author can see the note."}}catch(o){if(o instanceof C){b=!1,R(o.message);return}const m=o;m.data?.report&&(e.report=m.data.report),u={kind:"bad",text:m.message}}b=!1,g(),$()}a("#subs").addEventListener("click",t=>{const e=t.target.closest("[data-id]");e&&nt(e.dataset.id)});a("#f-rarity").onchange=$;a("#f-status").onchange=$;a("#btn-refresh").onclick=$;a("#btn-signout").onclick=at;a("#btn-test").onclick=it;a("#cut").oninput=t=>{if(!c?.world)return;const e=Number(t.target.value);d=e>=c.world.maxY?null:e,a("#cut-val").textContent=d===null?"all":String(d),E()};function F(){requestAnimationFrame(F),!f&&(h.update(),r.render())}L();g();M();F();v?$():R();
