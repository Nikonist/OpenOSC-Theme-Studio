"use strict";
/* ===== UI wiring ===== */
const $ = id => document.getElementById(id);
const H = (tag,attrs,html)=>{ const e=document.createElement(tag); if(attrs) Object.keys(attrs).forEach(k=>e.setAttribute(k,attrs[k])); if(html!=null) e.innerHTML=html; return e; };
let zoom = 1.5, lastBase = null; /* lastBase: text of the user's settings.json */
const cv = $("scr"), ctx = cv.getContext("2d");
function sizeCanvas(){
  const dpr = window.devicePixelRatio||1;
  cv.style.width = (320*zoom)+"px"; cv.style.height=(240*zoom)+"px";
  cv.width = Math.round(320*zoom*dpr); cv.height = Math.round(240*zoom*dpr);
  ctx.setTransform(zoom*dpr,0,0,zoom*dpr,0,0);
}
let raf = 0;
function redraw(){ if(raf) return; raf = requestAnimationFrame(()=>{ raf=0; drawAll(ctx); refreshExport(); }); }

/* ---------- header ---------- */
function seg(container, items, get, set){
  container.innerHTML=""; items.forEach(it=>{ const b=H("button",{type:"button"},it[1]); if(get()===it[0]) b.className="on"; b.onclick=()=>{ set(it[0]); seg(container,items,get,set); }; container.appendChild(b); });
}
function initHeader(){
  seg($("modelSeg"),[["zt703s","ZT-703S"],["zt706s","ZT-706S"]],()=>S.model,v=>{ S.model=v; $("devName").textContent=MODEL[v].name; redraw(); });
  const scr=[["scope","Oscilloscope"],["multimeter","Multimeter"],["dmm-analog","Multimeter dial"],["generator","Generator"],["menu","Menu"]];
  seg($("screenSeg"),scr,()=>S.screen,v=>{ S.screen=v; const m=curMode(); if(m && S.sel.mode!==m){ S.sel={mode:m,i:firstUsed(m)}; } buildChips(); syncElement(); redraw(); });
  seg($("zoomSeg"),[[1.5,"1.5×"],[2,"2×"],[2.5,"2.5×"]],()=>zoom,v=>{ zoom=v; sizeCanvas(); redraw(); });
  $("devName").textContent=MODEL[S.model].name;
}
function firstUsed(m){ for(let i=0;i<9;i++) if(!unusedFor(m,i)&&S.elements[m][i].visible) return i; return 0; }

/* ---------- palette pane ---------- */
function colorRow(id,label,get,set,opt){
  const r=H("div",{class:"row"}); r.appendChild(H("label",null,label));
  const c=H("input",{type:"color",id:id+"-c"}), t=H("input",{type:"text",class:"hex",id:id+"-t",maxlength:7,spellcheck:"false"});
  r.appendChild(c); r.appendChild(t);
  const apply=v=>{ set(v); redraw(); syncColors(); };
  c.oninput=()=>apply(c.value.toUpperCase());
  t.oninput=()=>{ let v=t.value.trim(); if(v&&v[0]!=="#") v="#"+v; if(isHex(v)) apply(v.toUpperCase()); };
  t.onblur=()=>syncColors();
  if(opt&&opt.clear){ const b=H("button",{type:"button",class:"btn sm"},"auto"); b.onclick=()=>{ opt.clear(); redraw(); syncColors(); }; r.appendChild(b); }
  return r;
}
function initPalette(){
  const pr=$("presets"); PRESETS.forEach(p=>{
    const d=H("div",{class:"preset",title:"Apply this palette"}); d.appendChild(H("div",{class:"n"},p.n));
    const sw=H("div",{class:"sw"}); ["background","panel","grid","foreground","accent","channel1","channel2","generator"].forEach(k=>sw.appendChild(H("i",{style:"background:"+p.c[k]})));
    d.appendChild(sw); d.onclick=()=>{ PALETTE_KEYS.forEach(k=>S.colors[k]=p.c[k]); redraw(); syncColors(); }; pr.appendChild(d);
  });
  const box=$("palRows"); PALETTE_KEYS.forEach(k=>box.appendChild(colorRow("pal-"+k,PALETTE_LABEL[k],()=>S.colors[k],v=>S.colors[k]=v)));
  $("randBtn").onclick=randomPalette;
  $("swapBtn").onclick=()=>{ const c=S.colors; [c.channel1,c.channel2]=[c.channel2,c.channel1]; redraw(); syncColors(); };
}
function hsl(h,s,l){ s/=100;l/=100; const k=n=>(n+h/30)%12, a=s*Math.min(l,1-l), f=n=>l-a*Math.max(-1,Math.min(k(n)-3,Math.min(9-k(n),1))); return r2h([f(0)*255,f(8)*255,f(4)*255]); }
function randomPalette(){
  const h=Math.random()*360, dark=Math.random()<.8, c=S.colors;
  c.background=hsl(h,dark?35:25,dark?7:96); c.panel=hsl(h,dark?30:22,dark?13:90); c.grid=hsl(h,dark?28:18,dark?24:78);
  c.foreground=hsl(h,dark?20:30,dark?90:12); c.muted=hsl(h,12,dark?64:38); c.accent=hsl((h+170)%360,85,dark?62:38);
  c.channel1=hsl((h+60)%360,95,dark?58:36); c.channel2=hsl((h+200)%360,90,dark?58:36); c.generator=hsl((h+30)%360,95,dark?60:40);
  c.math=hsl((h+120)%360,70,dark?60:34); c.reference=hsl((h+280)%360,80,dark?72:42); c.cursor=c.foreground;
  redraw(); syncColors();
}
function syncColors(){
  PALETTE_KEYS.forEach(k=>{ const c=$("pal-"+k+"-c"),t=$("pal-"+k+"-t"); if(c&&c.value.toUpperCase()!==S.colors[k]) c.value=S.colors[k]; if(t&&document.activeElement!==t) t.value=S.colors[k]; });
  syncElement(); syncAdv();
}

/* ---------- elements pane ---------- */
function buildChips(){
  const m=curMode(), box=$("chips"); box.innerHTML="";
  $("elNote").textContent = !m ? "The menu screen has no theme elements; it uses the palette colours (Panels, Grid, Accent, Text)." :
    m==="multimeter" ? "Multimeter: text colours come from the DMM look (Advanced tab) which is based on the palette. The Key-card element only sets the soft-key accent colour." :
    m==="generator" ? "Generator: the Preview element's colour is also the preview curve. Key-card element sets the soft-key accent." : "Click an element here or on the screen. Drag it on the screen to move it. Arrow keys nudge (Shift = 10 px).";
  $("elEditor").style.display = m?"block":"none"; if(!m) return;
  ELS.forEach((id,i)=>{
    const e=S.elements[m][i], un=unusedFor(m,i);
    const c=H("span",{class:"chip"+(S.sel.mode===m&&S.sel.i===i?" on":"")+(e.visible?"":" off")},(i===6&&m!=="scope"?"Key cards":ELNAME[id].split(" / ")[0]));
    if(un) c.style.opacity=.45; c.title=ELHINT[m][id];
    c.onclick=()=>{ S.sel={mode:m,i}; buildChips(); syncElement(); redraw(); }; box.appendChild(c);
  });
}
function selEl(){ const m=curMode(); return m&&S.sel.mode===m ? S.elements[m][S.sel.i] : null; }
function initElements(){
  $("layoutSel").onchange=()=>{ const l=$("layoutSel").value; if(l===S.layout) return;
    if(!confirm("Switching the layout preset resets all element positions to the stock "+l+" layout. Continue?")){ $("layoutSel").value=S.layout; return; }
    S.layout=l; S.elements=elementsFor(l); S.sel={mode:curMode()||"scope",i:1}; buildChips(); syncElement(); redraw(); };
  const num=(id,key,lo,hi)=>{ $(id).oninput=()=>{ const e=selEl(); if(!e) return; const v=parseInt($(id).value,10); if(Number.isInteger(v)){ e[key]=Math.max(lo,Math.min(hi,v)); redraw(); } }; $(id).onchange=syncElement; };
  num("el-x","x",0,319); num("el-y","y",0,239); num("el-w","width",1,320); num("el-h","height",1,240); num("el-z","z",0,Z_MAX);
  FONTS.forEach(f=>$("el-font").appendChild(H("option",{value:f},f+" px")));
  $("el-font").onchange=()=>{ const e=selEl(); if(e){ e.font=parseInt($("el-font").value,10); redraw(); } };
  $("el-vis").onchange=()=>{ const e=selEl(); if(e){ e.visible=$("el-vis").checked; buildChips(); redraw(); } };
  $("el-auto").onchange=()=>{ const e=selEl(); if(!e) return; if($("el-auto").checked) e.color=null; else e.color=elColor(S.sel.mode,S.sel.i); redraw(); syncElement(); };
  const cc=$("el-c"), ct=$("el-t");
  const setc=v=>{ const e=selEl(); if(e){ e.color=v; redraw(); syncElement(); } };
  cc.oninput=()=>setc(cc.value.toUpperCase());
  ct.oninput=()=>{ let v=ct.value.trim(); if(v&&v[0]!=="#") v="#"+v; if(isHex(v)) setc(v.toUpperCase()); };
  $("el-icon").oninput=()=>{ const e=S.elements[curMode()||"scope"][5]; e.icon=$("el-icon").value.trim(); redraw(); };
  $("el-reset").onclick=()=>{ const m=curMode(), e=selEl(); if(!e) return; const b=DEF[S.layout][m][S.sel.i]; Object.assign(e,{x:b.x,y:b.y,width:b.width,height:b.height,visible:b.visible,font:b.font,z:b.z,color:null,icon:""}); buildChips(); syncElement(); redraw(); };
  $("el-resetall").onclick=()=>{ const m=curMode(); if(!m) return; S.elements[m]=elementsFor(S.layout)[m]; buildChips(); syncElement(); redraw(); };
  $("el-fwd").onclick=()=>{ const e=selEl(); if(e){ e.z=Math.min(Z_MAX,e.z+1); syncElement(); redraw(); } };
  $("el-back").onclick=()=>{ const e=selEl(); if(e){ e.z=Math.max(0,e.z-1); syncElement(); redraw(); } };
}
function syncElement(){
  $("layoutSel").value=S.layout;
  const m=curMode(), e=selEl(); if(!m||!e) return;
  const set=(id,v)=>{ const n=$(id); if(document.activeElement!==n) n.value=v; };
  set("el-x",e.x); set("el-y",e.y); set("el-w",e.width); set("el-h",e.height); set("el-z",e.z); $("el-font").value=e.font; $("el-vis").checked=e.visible;
  $("el-name").textContent=ELNAME[ELS[S.sel.i]]+(S.sel.i===6&&m!=="scope"?" (soft-key cards colour only)":"");
  $("el-hint").textContent=ELHINT[m][ELS[S.sel.i]];
  const col=elColor(m,S.sel.i); $("el-auto").checked=!e.color; $("el-c").value=col; set("el-t",col);
  const roleName=autoRole(S.layout,m,S.sel.i);
  $("el-autolbl").textContent="Auto (follows palette: "+PALETTE_LABEL[roleName]+")";
  $("icon-row").style.display=S.sel.i===5?"flex":"none"; set("el-icon",S.elements[m][5].icon||"");
  const ign=(m==="multimeter"&&[2,3,4,7].indexOf(S.sel.i)>=0);
  $("el-colnote").textContent= ign ? "Preview colour comes from the DMM look; this colour is saved in theme.json but the firmware overrides it for the multimeter." : "";
  buildChips();
}

/* mouse editing on the screen */
let drag=null;
function logical(ev){ const r=cv.getBoundingClientRect(); return [(ev.clientX-r.left)*320/r.width,(ev.clientY-r.top)*240/r.height]; }
cv.addEventListener("mousedown",ev=>{
  const m=curMode(); if(!m) return; const p=logical(ev), x=p[0], y=p[1];
  const i=hitTest(x,y); if(i==null) return; S.sel={mode:m,i}; const e=S.elements[m][i];
  drag={kind:"move",x0:x,y0:y,ex:e.x,ey:e.y}; buildChips(); syncElement(); redraw(); ev.preventDefault();
});
window.addEventListener("mousemove",ev=>{
  if(!drag){ if(ev.target===cv){ const m=curMode(),p=logical(ev); let cur="default"; if(m && hitTest(p[0],p[1])!=null) cur="move"; cv.style.cursor=cur; } return; }
  const e=selEl(); if(!e) return; const p=logical(ev), dx=Math.round(p[0]-drag.x0), dy=Math.round(p[1]-drag.y0);
  if(drag.kind==="move"){ e.x=Math.max(0,Math.min(320-e.width,drag.ex+dx)); e.y=Math.max(0,Math.min(240-e.height,drag.ey+dy)); }
  syncElement(); redraw();
});
window.addEventListener("mouseup",()=>{ drag=null; });
document.addEventListener("keydown",ev=>{
  const t=ev.target.tagName; if(t==="INPUT"||t==="TEXTAREA"||t==="SELECT") return;
  const e=selEl(), m=curMode(); if(!e||!m||unusedFor(m,S.sel.i)) return;
  const d=ev.shiftKey?10:1; let h=true;
  if(ev.key==="ArrowLeft") e.x=Math.max(0,e.x-d); else if(ev.key==="ArrowRight") e.x=Math.min(320-e.width,e.x+d);
  else if(ev.key==="ArrowUp") e.y=Math.max(0,e.y-d); else if(ev.key==="ArrowDown") e.y=Math.min(240-e.height,e.y+d); else h=false;
  if(h){ ev.preventDefault(); syncElement(); redraw(); }
});

/* ---------- plot pane ---------- */
function choiceRow(label,id,opts,get,set,box){
  const r=H("div",{class:"row"}); r.appendChild(H("label",null,label));
  const s=H("select",{id:id,class:"grow"}); opts.forEach(o=>s.appendChild(H("option",{value:o[0]},o[1]))); s.onchange=()=>{ set(s.value); touchPlot(); }; r.appendChild(s); box.appendChild(r); return s;
}
function checkRow(label,id,get,set,box){
  const r=H("div",{class:"row"}); r.appendChild(H("label",null,label)); const c=H("input",{type:"checkbox",id:id}); c.onchange=()=>{ set(c.checked); touchPlot(); }; r.appendChild(c); box.appendChild(r);
}
function rangeRow(label,id,min,max,step,set,box){
  const r=H("div",{class:"row"}); r.appendChild(H("label",null,label)); const g=H("input",{type:"range",id:id,min:min,max:max,step:step}); const v=H("span",{id:id+"-v",style:"width:40px;text-align:right"},""); g.oninput=()=>{ set(parseInt(g.value,10)); v.textContent=g.value; touchPlot(); }; r.appendChild(g); r.appendChild(v); box.appendChild(r);
}
function touchPlot(){ S.plotTouched=true; $("plotInc").checked=true; redraw(); }
function initPlot(){
  const b=$("plotRows"), P=()=>S.plot;
  choiceRow("Grid","pl-grid",[["full","Full"],["major","Major lines"],["axes","Axes only"],["none","None"]],0,v=>P().grid=v,b);
  rangeRow("Grid brightness","pl-gb",0,100,10,v=>P().grid_brightness=v,b);
  checkRow("Square divisions","pl-sq",0,v=>S.square_grid=v,b);
  choiceRow("Trace style","pl-style",[["vectors","Lines"],["points","Points"],["envelope","Envelope"]],0,v=>P().style=v,b);
  choiceRow("Interpolation","pl-int",[["linear","Linear"],["sinc","Sinc"],["spline","Spline"]],0,v=>P().interpolation=v,b);
  checkRow("Glow","pl-glow",0,v=>P().glow=v,b);
  checkRow("Show scale","pl-scale",0,v=>P().show_scale=v,b);
  checkRow("Zero markers","pl-zero",0,v=>P().show_zero=v,b);
  checkRow("Trigger markers","pl-trig",0,v=>P().show_trigger=v,b);
  [0,1].forEach(c=>{
    b.appendChild(H("h3",null,"CH"+(c+1)+" trace"));
    choiceRow("Line width","pl-w"+c,[[1,"1 px"],[2,"2 px"],[3,"3 px"]],0,v=>P().channels[c].width=parseInt(v,10),b);
    rangeRow("Brightness","pl-b"+c,10,100,10,v=>P().channels[c].trace_brightness=v,b);
    checkRow("Visible","pl-v"+c,0,v=>P().channels[c].visible=v,b);
    checkRow("Inverted","pl-i"+c,0,v=>P().channels[c].invert=v,b);
  });
  $("plotInc").onchange=()=>{ S.plotTouched=$("plotInc").checked; redraw(); };
}
function syncPlot(){
  const P=S.plot, v=(id,x)=>{ const n=$(id); if(n) n.value=x; }, c=(id,x)=>{ const n=$(id); if(n) n.checked=!!x; };
  v("pl-grid",P.grid); v("pl-gb",P.grid_brightness); $("pl-gb-v").textContent=P.grid_brightness; c("pl-sq",S.square_grid); v("pl-style",P.style); v("pl-int",P.interpolation); c("pl-glow",P.glow); c("pl-scale",P.show_scale); c("pl-zero",P.show_zero); c("pl-trig",P.show_trigger);
  [0,1].forEach(i=>{ v("pl-w"+i,P.channels[i].width); v("pl-b"+i,P.channels[i].trace_brightness); $("pl-b"+i+"-v").textContent=P.channels[i].trace_brightness; c("pl-v"+i,P.channels[i].visible); c("pl-i"+i,P.channels[i].invert); });
  $("plotInc").checked=S.plotTouched;
}

/* ---------- advanced pane (settings.json) ---------- */
function initAdvanced(){
  const ss=$("scSchemeSel"); [["current","Current (use theme colours)"],["high_contrast","High contrast"],["daylight","Daylight"],["amber","Amber"]].forEach(o=>ss.appendChild(H("option",{value:o[0]},o[1])));
  ss.onchange=()=>{ S.scopeApp.scheme=ss.value; redraw(); };
  const sr=$("scRoles"); SCOPE_ROLES.forEach(r=>sr.appendChild(colorRow("sc-"+r[0],r[1],0,v=>S.scopeApp.roles[r[0]]=v,{clear:()=>delete S.scopeApp.roles[r[0]]})));
  const ps=$("mtPreset"); [["custom","Custom (use the choices below)"],["hybrid","Hybrid (amber reading, white dial, cyan cards)"]].forEach(o=>ps.appendChild(H("option",{value:o[0]},o[1])));
  ps.onchange=()=>{ S.meterApp.preset=ps.value; redraw(); };
  const pl=$("mtPalette"); [["dark","Dark (theme colours)"],["amber","Amber"],["paper","Paper"]].forEach(o=>pl.appendChild(H("option",{value:o[0]},o[1]))); pl.onchange=()=>{ S.meterApp.palette=pl.value; redraw(); };
  const fc=$("mtFace"); [["ibm","IBM Plex Sans"],["mono","Noto Sans Mono"],["segment","7-segment"]].forEach(o=>fc.appendChild(H("option",{value:o[0]},o[1]))); fc.onchange=()=>{ S.meterApp.face=fc.value; redraw(); };
  const mr=$("mtRoles");
  METER_ROLES.forEach(r=>{
    const k=r[0], opt=r[2], row=H("div",{class:"rolem"}); row.appendChild(H("span",{class:"nm"},r[1]));
    const c=H("input",{type:"color",id:"mt-"+k+"-c"}), t=H("input",{type:"text",class:"hex",id:"mt-"+k+"-t",maxlength:7});
    const setC=v=>{ const o=S.meterApp.roles[k]=S.meterApp.roles[k]||{}; o.c=v; if(S.meterApp.preset==="hybrid"){ S.meterApp.preset="custom"; ps.value="custom"; } redraw(); syncAdv(); };
    c.oninput=()=>setC(c.value.toUpperCase()); t.oninput=()=>{ let v=t.value.trim(); if(v&&v[0]!=="#")v="#"+v; if(isHex(v)) setC(v.toUpperCase()); };
    row.appendChild(c); row.appendChild(t);
    const mk=(list,key)=>{ if(!list){ row.appendChild(H("span")); return; } const s=H("select",{id:"mt-"+k+"-"+key}); s.appendChild(H("option",{value:""},"auto")); list.forEach(x=>s.appendChild(H("option",{value:x},x)));
      s.onchange=()=>{ const o=S.meterApp.roles[k]=S.meterApp.roles[k]||{}; if(s.value) o[key]=s.value; else delete o[key]; redraw(); }; row.appendChild(s); };
    mk(opt.f,"f"); mk(opt.s,"s");
    const clr=H("button",{type:"button",class:"btn sm",title:"Back to inherited"},"×"); clr.onclick=()=>{ delete S.meterApp.roles[k]; redraw(); syncAdv(); }; row.appendChild(clr);
    mr.appendChild(row);
  });
}
function syncAdv(){
  const pal=scopePal(); $("scSchemeSel").value=S.scopeApp.scheme;
  SCOPE_ROLES.forEach(r=>{ const k=r[0], ov=S.scopeApp.roles[k], cv_=ov||pal.sel[k]||(k==="trigger"?pal.channel1:k==="tag_text"?"#0B1120":pal.foreground);
    const c=$("sc-"+k+"-c"),t=$("sc-"+k+"-t"); if(c) c.value=cv_; if(t&&document.activeElement!==t) t.value=ov?ov:"auto"; });
  $("mtPreset").value=S.meterApp.preset; $("mtPalette").value=S.meterApp.palette; $("mtFace").value=S.meterApp.face;
  const L=meterLook();
  METER_ROLES.forEach(r=>{ const k=r[0], ov=S.meterApp.roles[k]||{}; const c=$("mt-"+k+"-c"),t=$("mt-"+k+"-t"); if(c) c.value=L.col[k]; if(t&&document.activeElement!==t) t.value=(S.meterApp.preset==="hybrid"||ov.c)?L.col[k]:"auto";
    const f=$("mt-"+k+"-f"), s=$("mt-"+k+"-s"); if(f) f.value=ov.f||""; if(s) s.value=ov.s||""; });
  $("mtRoles").style.opacity = S.meterApp.preset==="hybrid" ? .55 : 1;
}

/* ---------- export ---------- */
function download(name,text){
  const b=new Blob([text],{type:"application/json"});
  if(navigator.msSaveBlob){ navigator.msSaveBlob(b,name); return; }
  const a=H("a",{href:URL.createObjectURL(b),download:name}); document.body.appendChild(a); a.click(); setTimeout(()=>{ URL.revokeObjectURL(a.href); a.remove(); },500);
}
async function saveAs(name,text){
  if(window.showSaveFilePicker){
    try{ const h=await window.showSaveFilePicker({suggestedName:name,types:[{description:"JSON",accept:{"application/json":[".json"]}}]}); const w=await h.createWritable(); await w.write(text); await w.close(); toast("Saved "+name); return; }catch(e){ if(e&&e.name==="AbortError") return; }
  }
  download(name,text);
}
function copy(text){
  const done=()=>toast("Copied to clipboard");
  if(navigator.clipboard&&navigator.clipboard.writeText){ navigator.clipboard.writeText(text).then(done,()=>fallbackCopy(text,done)); } else fallbackCopy(text,done);
}
function fallbackCopy(text,done){ const t=H("textarea"); t.value=text; document.body.appendChild(t); t.select(); try{document.execCommand("copy");done();}catch(e){} t.remove(); }
let toastT=0; function toast(m){ const t=$("toast"); t.textContent=m; t.style.opacity=1; clearTimeout(toastT); toastT=setTimeout(()=>t.style.opacity=0,1800); }
function refreshExport(){
  const v=validate(), txt=themeJson(), bytes=new Blob([txt]).size;
  $("themeOut").value=txt; const msgs=[];
  v.err.forEach(m=>msgs.push('<div class="msg err">'+esc(m)+'</div>'));
  if(bytes>THEME_MAX) msgs.push('<div class="msg err">theme.json is '+bytes+' bytes; the device accepts at most '+THEME_MAX+'.</div>');
  v.warn.forEach(m=>msgs.push('<div class="msg warn">'+esc(m)+'</div>'));
  if(!v.err.length&&bytes<=THEME_MAX) msgs.unshift('<div class="msg ok">theme.json is valid for the firmware ('+bytes+' of '+THEME_MAX+' bytes).</div>');
  $("themeMsgs").innerHTML=msgs.join(""); const ok=!v.err.length&&bytes<=THEME_MAX;
  ["dlTheme","cpTheme","saTheme"].forEach(id=>$(id).disabled=!ok);
  /* settings.json */
  let sm=[]; let st="";
  try{ st=mergeSettings(lastBase); const sb=new Blob([st]).size; $("setOut").value=st;
    if(sb>SETTINGS_MAX) sm.push('<div class="msg err">settings.json would be '+sb+' bytes; the firmware refuses files over '+SETTINGS_MAX+' (it then restores its backup). Reset some role overrides.</div>');
    else sm.push('<div class="msg ok">settings.json: '+sb+' of '+SETTINGS_MAX+' bytes'+(lastBase?" (merged into your file)":" (new file: all other settings at defaults)")+'.</div>');
    ["dlSet","cpSet","saSet"].forEach(id=>$(id).disabled=sb>SETTINGS_MAX);
  }catch(e){ sm.push('<div class="msg err">'+esc(e.message)+'</div>'); $("setOut").value=""; ["dlSet","cpSet","saSet"].forEach(id=>$(id).disabled=true); }
  $("setMsgs").innerHTML=sm.join("");
}
function esc(s){ return String(s).replace(/[&<>]/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;"}[c])); }
function initExport(){
  $("dlTheme").onclick=()=>download("theme.json",$("themeOut").value);
  $("cpTheme").onclick=()=>copy($("themeOut").value);
  $("saTheme").onclick=()=>saveAs("theme.json",$("themeOut").value);
  $("dlSet").onclick=()=>download("settings.json",$("setOut").value);
  $("cpSet").onclick=()=>copy($("setOut").value);
  $("saSet").onclick=()=>saveAs("settings.json",$("setOut").value);
  $("setFile").onchange=()=>{ const f=$("setFile").files[0]; if(!f) return; const r=new FileReader(); r.onload=()=>{ try{ JSON.parse(r.result); lastBase=r.result; $("setFileName").textContent=f.name; }catch(e){ lastBase=null; $("setFileName").textContent="(invalid JSON)"; } refreshExport(); }; r.readAsText(f); };
  $("setClear").onclick=()=>{ lastBase=null; $("setFile").value=""; $("setFileName").textContent="no file loaded"; refreshExport(); };
  if(!window.showSaveFilePicker){ $("saTheme").style.display="none"; $("saSet").style.display="none"; }
  $("libSave").onclick=()=>{ const n=($("libName").value||"Theme").trim(); const lib=loadLib(); lib[n]=snapshot(); storeLib(lib); renderLib(); toast("Saved '"+n+"'"); };
  $("projSave").onclick=()=>download(($("libName").value||"theme").replace(/[^\w\- ]+/g,"_")+".studio.json",JSON.stringify(Object.assign({app:"openosc-theme-studio"},snapshot()),null,1));
  renderLib();
}
function snapshot(){ return {state:clone(S),base:lastBase}; }
function loadLib(){ try{ return JSON.parse(localStorage.getItem("openosc-studio-lib")||"{}"); }catch(e){ return {}; } }
function storeLib(l){ try{ localStorage.setItem("openosc-studio-lib",JSON.stringify(l)); }catch(e){ toast("Browser storage is unavailable; use Save project file."); } }
function renderLib(){
  const box=$("libList"), lib=loadLib(), keys=Object.keys(lib); box.innerHTML=keys.length?"":'<div class="note">No saved themes yet.</div>';
  keys.forEach(k=>{ const d=H("div",{class:"libitem"}); d.appendChild(H("span",null,esc(k)));
    const l=H("button",{class:"btn sm"},"Load"), x=H("button",{class:"btn sm"},"Delete");
    l.onclick=()=>{ applyState(lib[k].state); lastBase=lib[k].base||null; $("libName").value=k; }; x.onclick=()=>{ delete lib[k]; storeLib(lib); renderLib(); };
    d.appendChild(l); d.appendChild(x); box.appendChild(d); });
}
function applyState(st){
  const keep={model:S.model,screen:S.screen}; S=Object.assign(newState(),st); S.model=keep.model; S.screen=keep.screen;
  S.sel={mode:curMode()||"scope",i:1}; fullSync(); redraw();
}
function fullSync(){ buildChips(); syncColors(); syncPlot(); syncAdv(); syncElement(); $("layoutSel").value=S.layout; }

/* ---------- open file (theme.json or project) ---------- */
function initOpen(){
  $("openBtn").onclick=()=>$("openFile").click();
  $("openFile").onchange=()=>{ const f=$("openFile").files[0]; if(!f) return; const r=new FileReader();
    r.onload=()=>{ try{ const j=JSON.parse(r.result);
        if(j.app==="openosc-theme-studio"){ applyState(j.state); lastBase=j.base||null; toast("Project loaded"); }
        else { const n=importTheme(r.result); const keep={model:S.model,screen:S.screen}; S=n; S.model=keep.model; S.screen=keep.screen; S.sel={mode:curMode()||"scope",i:1}; fullSync(); redraw(); toast("theme.json loaded"); }
      }catch(e){ alert("Could not open this file: "+e.message); } $("openFile").value=""; };
    r.readAsText(f); };
  $("resetBtn").onclick=()=>{ if(!confirm("Reset everything to the stock theme?")) return; const keep={model:S.model,screen:S.screen}; S=newState(); S.model=keep.model; S.screen=keep.screen; S.sel={mode:curMode()||"scope",i:1}; lastBase=null; $("setFileName").textContent="no file loaded"; fullSync(); redraw(); };
  $("aboutBtn").onclick=()=>{
    alert("OpenOSC Theme Studio v1.0\nBy Nikonist\n\nUnofficial community tool for OpenOSC on ZT-703S / ZT-706S.\nCreates theme.json (and optional settings.json) for the device screenshot / UI look.\n\nPreview approximates the device screens; fonts may differ slightly from the built-in LVGL fonts.");
  };
}


/* ---------- tabs & toggles ---------- */
function initTabs(){
  const tabs=document.querySelectorAll("#tabs button");
  tabs.forEach(b=>b.onclick=()=>{ tabs.forEach(x=>x.className=""); b.className="on"; document.querySelectorAll(".pane").forEach(p=>p.className="pane"+(p.id==="pane-"+b.dataset.t?" on":"")); });
  $("tgKeys").onchange=()=>{ V.softkeys=$("tgKeys").checked; redraw(); };
  $("tgRun").onchange=()=>{ V.running=$("tgRun").checked; redraw(); };
  $("shotBtn").onclick=()=>{ drawAll(ctx); cv.toBlob(b=>{ const a=H("a",{href:URL.createObjectURL(b),download:"preview-"+S.model+"-"+S.screen+".png"}); document.body.appendChild(a); a.click(); a.remove(); }); };
}


/* ---------- start ---------- */
window.addEventListener("DOMContentLoaded",()=>{
  sizeCanvas(); initHeader(); initPalette(); initElements(); initPlot(); initAdvanced(); initExport(); initOpen(); initTabs();
  fullSync(); redraw();
  window.addEventListener("resize",()=>{ sizeCanvas(); redraw(); });
});
