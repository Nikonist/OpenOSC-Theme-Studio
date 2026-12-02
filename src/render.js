"use strict";
/* ===== Screen renderer: draws the 320x240 panel on a canvas ===== */
const FAM = {ibm:'"IBM Plex Sans","Segoe UI","Helvetica Neue",Arial,sans-serif',mono:'"Noto Sans Mono",Consolas,"DejaVu Sans Mono","Courier New",monospace'};
const MODEL = {
  zt703s:{name:"ZT-703S",range:"2.5V",scale:["0","5","10","15","20","25"],lit:2,gen:"DAC 600-3600, factory label 2.5V"},
  zt706s:{name:"ZT-706S",range:"6.6V",scale:["0","1","2","3","4","5","6"],lit:1,gen:"Module output, up to 10 MHz"}
};
const V = {softkeys:true, running:true, showSel:true, dmmDial:false};

function h2r(h){ h=h.replace("#",""); return [parseInt(h.substr(0,2),16),parseInt(h.substr(2,2),16),parseInt(h.substr(4,2),16)]; }
function r2h(r){ return "#"+r.map(v=>hex2(Math.max(0,Math.min(255,Math.round(v))))).join("").toUpperCase(); }
function mix(a,b,t){ const x=h2r(a),y=h2r(b); return r2h([x[0]*t+y[0]*(1-t),x[1]*t+y[1]*(1-t),x[2]*t+y[2]*(1-t)]); }
function lum(c){ const r=h2r(c); return (299*r[0]+587*r[1]+114*r[2])/1000; }
function ink(fill){ return lum(fill)>140 ? "#0B1120" : "#F8FAFC"; }
function rng(seed){ return function(){ seed|=0; seed=seed+0x6D2B79F5|0; let t=Math.imul(seed^seed>>>15,1|seed); t=t+Math.imul(t^t>>>7,61|t)^t; return ((t^t>>>14)>>>0)/4294967296; }; }

/* ---- effective palettes ---- */
function scopePal(){
  const c = S.colors, a = S.scopeApp;
  const P = {background:c.background,panel:c.panel,text:c.foreground,secondary:c.muted,grid:c.grid,channel1:c.channel1,channel2:c.channel2,math:c.math,reference:c.reference,cursor:c.cursor,selection:c.accent,trigger:null,readout:null,tag_text:null};
  const sch = SCOPE_SCHEMES[a.scheme];
  if(sch) Object.keys(sch).forEach(k=>P[k]=sch[k]);
  Object.keys(a.roles).forEach(k=>{ if(a.roles[k]) P[k]=a.roles[k]; });
  if(!P.readout) P.readout = P.text;
  const custom = a.scheme!=="current" || Object.keys(a.roles).some(k=>a.roles[k]);
  return {
    background:P.background,panel:P.panel,foreground:P.text,muted:P.secondary,grid:P.grid,channel1:P.channel1,channel2:P.channel2,math:P.math,reference:P.reference,cursor:P.cursor,accent:P.selection,generator:c.generator,
    readout:P.readout,trigger:P.trigger,tag:P.tag_text,custom,sel:P
  };
}
function scopeElColor(i, pal){
  const e = S.elements.scope[i];
  if(e.color) return e.color;
  const role = autoRole(S.layout,"scope",i);
  if(pal.custom){
    if(i===6||i===4||i===8) return pal.accent;      // Parameters, Unit, Preview: Selection
    if(i===2) return pal.readout;                   // Measurements: Readout
    return pal.foreground;
  }
  return pal[role];
}
function meterLook(){
  const c = S.colors, m = S.meterApp;
  const base = m.palette==="amber"?METER_PALETTES.amber : m.palette==="paper"?METER_PALETTES.paper :
    {background:c.background,ink:c.foreground,muted:c.muted,accent:c.accent,grid:c.grid,needle:"#F87171"};
  const params = elColor("multimeter",6);
  const ap = m.preset==="hybrid" ? HYBRID : null;
  const face = m.preset==="hybrid" ? "ibm" : m.face;
  const roleDef = {background:base.background,reading:base.ink,unit:base.accent,function:base.accent,arc:base.ink,ticks:base.ink,scale_numbers:base.ink,needle:base.needle,stat_names:base.muted,minimum:base.ink,maximum:base.ink,average:base.ink,range:base.ink,secondary:base.ink,mode:base.accent,details:base.muted,bar:base.accent,card_active:params,card_inactive:c.muted,card_text:c.foreground,card_selection:params};
  const L = {palette:base,face:face,col:{},font:{},style:{}};
  METER_ROLES.forEach(r=>{
    const k=r[0]; let ov = ap ? ap[k] : m.roles[k]; ov = ov || {};
    let col = ov.c; if(col && col.charAt(0)!=="#") col = SWATCH[col];
    L.col[k] = col || roleDef[k];
    L.font[k] = ov.f || (k==="reading"?face:"ibm");
    L.style[k] = ov.s || "thin";
  });
  if(m.preset!=="hybrid" && m.roles.reading && m.roles.reading.f) L.face = m.roles.reading.f;
  L.font.reading = L.face;
  return L;
}

/* ---- drawing helpers ---- */
let X;
function T(str,x,y,o){
  o=o||{}; const size=o.size||12;
  X.font=(o.weight||"500")+" "+size+"px "+(FAM[o.fam]||FAM.ibm);
  X.fillStyle=o.color||"#fff"; X.textAlign=o.align||"left"; X.textBaseline=o.base||"top";
  X.fillText(str,x,y);
}
function tw(str,size,fam,weight){ X.font=(weight||"500")+" "+size+"px "+(FAM[fam]||FAM.ibm); return X.measureText(str).width; }
function rect(x,y,w,h,fill,stroke,r){
  X.beginPath();
  if(r){ X.moveTo(x+r,y);X.lineTo(x+w-r,y);X.quadraticCurveTo(x+w,y,x+w,y+r);X.lineTo(x+w,y+h-r);X.quadraticCurveTo(x+w,y+h,x+w-r,y+h);X.lineTo(x+r,y+h);X.quadraticCurveTo(x,y+h,x,y+h-r);X.lineTo(x,y+r);X.quadraticCurveTo(x,y,x+r,y); }
  else X.rect(x,y,w,h);
  if(fill){X.fillStyle=fill;X.fill();}
  if(stroke){X.strokeStyle=stroke;X.lineWidth=1;X.stroke();}
}
function hline(x1,x2,y,c){ X.fillStyle=c; X.fillRect(Math.round(x1),Math.round(y),Math.round(x2-x1),1); }
function vline(x,y1,y2,c){ X.fillStyle=c; X.fillRect(Math.round(x),Math.round(y1),1,Math.round(y2-y1)); }
function clip(x,y,w,h){ X.save(); X.beginPath(); X.rect(x,y,w,h); X.clip(); }

/* 7-segment digits for the "segment" reading face */
function seg7(str,x,y,w,h,color,align){
  const dw = h*0.52, gap = h*0.12, t = Math.max(2,h*0.1);
  const map={"0":"abcdef","1":"bc","2":"abdeg","3":"abcdg","4":"bcfg","5":"acdfg","6":"acdefg","7":"abc","8":"abcdefg","9":"abcdfg","-":"g","L":"def","O":"abcdef"};
  let total=0; for(const ch of str) total += ch==="."?t*1.6:(ch===" "?dw*0.5:dw+gap);
  let cx = align==="center"? x+(w-total)/2 : align==="right"? x+w-total : x;
  X.fillStyle=color;
  for(const ch of str){
    if(ch==="."){ X.fillRect(cx+t*0.1,y+h-t*1.2,t*1.2,t*1.2); cx+=t*1.6; continue; }
    if(ch===" "){ cx+=dw*0.5; continue; }
    const s=map[ch]||"", y0=y, m=y+h/2;
    const H=(yy)=>X.fillRect(cx+t*0.7,yy-t/2,dw-t*1.4,t), Vv=(xx,ya,yb)=>X.fillRect(xx-t/2,ya+t*0.6,t,yb-ya-t*1.2);
    if(s.indexOf("a")>=0)H(y0+t/2); if(s.indexOf("g")>=0)H(m); if(s.indexOf("d")>=0)H(y0+h-t/2);
    if(s.indexOf("f")>=0)Vv(cx+t/2,y0,m); if(s.indexOf("b")>=0)Vv(cx+dw-t/2,y0,m);
    if(s.indexOf("e")>=0)Vv(cx+t/2,m,y0+h); if(s.indexOf("c")>=0)Vv(cx+dw-t/2,m,y0+h);
    cx+=dw+gap;
  }
}
function bigText(str,box,size,color,face,align){
  if(face==="segment"){ const h=Math.min(size*0.78,box.height); seg7(str,box.x,box.y+(box.height-h)/2,box.width,h,color,align||"center"); return; }
  const fam = face==="mono"?"mono":"ibm";
  let sz=size; while(sz>8 && tw(str,sz,fam,"500")>box.width) sz-=1;
  const x = align==="left"?box.x : align==="right"?box.x+box.width : box.x+box.width/2;
  T(str,x,box.y+(box.height-sz*1.15)/2,{size:sz,color:color,fam:fam,align:align||"center",weight:"500"});
}

/* ---- status bar ---- */
function status(mode,pal,col){
  const e=S.elements[mode][0]; if(!e.visible) return;
  const states={scope:V.running?["RUN","#22C55E"]:["HOLD","#EF4444"],multimeter:["LIVE","#22C55E"],generator:["OFF",null]};
  const st=states[mode]; const fill=st[1]||pal.panel;
  const w=Math.min(e.width, tw(st[0],12,"ibm","700")+10), h=Math.min(e.height,17);
  rect(e.x,e.y,w,h,fill,null,2);
  T(st[0],e.x+w/2,e.y+(h-14)/2,{size:12,color:st[1]?ink(fill):col,align:"center",weight:"700"});
  /* fixed indicators on the right (not theme elements) */
  const fg=col, y=e.y;
  if(mode==="scope"){
    T("⊐",72,y,{size:12,color:pal.channel1}); T("1 1.65V",81,y+1,{size:12,color:pal.channel1});
    T("64K",221,y+1,{size:12,color:fg}); rect(257,y+4,25,9,null,fg); X.fillStyle=pal.accent; X.fillRect(264,y+5,12,7); X.fillStyle=fg; X.fillRect(270,y+3,1,11);
  }
  T(mode==="scope"?"5 fps":"0 fps",194,y+1,{size:12,color:fg,align:"right"});
  X.fillStyle=pal.accent; X.fillRect(199,y+2,1,11); X.fillRect(197,y+5,5,1); X.fillRect(196,y+3,1,3); X.fillRect(202,y+3,1,3);
  rect(303,y+3,13,9,null,fg); X.fillStyle="#22C55E"; X.fillRect(305,y+5,9,5); X.fillStyle=fg; X.fillRect(316,y+5,2,5);
}

/* ---- soft key cards ---- */
function softkeys(mode,pal,look){
  if(!V.softkeys) return;
  const gen=S.colors.generator;
  const items = mode==="scope"?[["Scale CH1","2V 20us"],["Position","CH1 DC x10"],["Trigger","CH1 AUTO"],["Analyze","Display"]]
    : mode==="generator"?[["Wave","Sine"],["Frequency","1kHz"],["Params","Dedicated"],["Output","OFF"]]
    : null;
  const bg = mode==="multimeter"?look.col.background:pal.background;
  X.fillStyle=bg; X.fillRect(0,206,320,34);
  for(let i=0;i<4;i++){
    const x=2+80*i,y=208,w=76,h=30;
    if(mode==="scope"){
      const sel=i===0; const fill=sel?pal.channel1:pal.panel; rect(x,y,w,h,fill,sel?null:pal.grid,2);
      const c=sel?(pal.tag||ink(fill)):pal.foreground;
      T(items[i][0],x+4,y+2,{size:12,color:c}); T(items[i][1],x+4,y+15,{size:12,color:c,weight:"600"});
    } else if(mode==="generator"){
      const sel=i===1, selc=elColor("generator",6);
      rect(x,y,w,h,pal.panel,sel?selc:pal.grid,2);
      T(items[i][0],x+4,y+2,{size:12,color:sel?selc:pal.muted}); T(items[i][1],x+4,y+15,{size:12,color:sel?selc:pal.foreground,weight:"600"});
    } else {
      const sel=i===0, f=look.col.card_selection;
      rect(x,y,w,h,mix(look.col.background,pal.panel,.35),sel?f:pal.grid,2);
      const signs=[["V=","V~"],["Ω","))) ▷| ⊔"],["A=","A~"],["mV=","mV~"]][i];
      if(i===0){ T("V═ ",x+4,y+2,{size:12,color:look.col.card_inactive}); T("V~",x+25,y+2,{size:12,color:look.col.card_active,weight:"700"}); T("V",x+4,y+15,{size:12,color:sel?f:look.col.card_text,fam:look.font.card_text});}
      else { T(signs.join("  "),x+4,y+2,{size:12,color:look.col.card_inactive}); }
    }
  }
}

/* ---- scope ---- */
function scopePlot(e,pal,col){
  const sc=S.plot, px=e.x+11, py=e.y+8, pw=Math.max(0,e.width-18), ph=Math.max(0,e.height-8);
  if(pw<4||ph<4) return;
  const gb=(S.plot.grid_brightness||100)/100, gridC=mix(pal.grid,pal.background,gb);
  let gx=px,gy=py,gw=pw,gh=ph, vdiv=8;
  if(S.square_grid){ const hz=Math.floor((pw-1)/10), vt=Math.floor((ph-1)/5), p=Math.min(hz,vt); if(p>0){ gw=p*10+1; gh=p*5+1; gx=px+Math.floor((pw-gw)/2); gy=py+Math.floor((ph-gh)/2); vdiv=5; } }
  rect(px,py,pw,ph,pal.background,null);
  const g=sc.grid;
  if(g!=="none"){
    X.fillStyle=gridC;
    if(g==="full"||g==="major"){
      for(let i=0;i<=10;i++){ const x=Math.round(gx+gw*i/10); if(g==="full"||i===0||i===10||i===5) vline(x,gy,gy+gh,gridC); }
      for(let j=0;j<=vdiv;j++){ const y=Math.round(gy+gh*j/vdiv); if(g==="full"||j===0||j===vdiv||j===vdiv/2) hline(gx,gx+gw,y,gridC); }
    }
    const cx=Math.round(gx+gw/2), cy=Math.round(gy+gh/2);
    vline(cx,gy,gy+gh,gridC); hline(gx,gx+gw,cy,gridC);
    if(g==="full"||g==="axes"){ for(let i=0;i<=50;i++){ const x=Math.round(gx+gw*i/50); X.fillRect(x,cy-2,1,5);} for(let j=0;j<=vdiv*5;j++){ const y=Math.round(gy+gh*j/(vdiv*5)); X.fillRect(cx-2,y,5,1);} }
  }
  const R=rng(7), z=[gy+gh*0.34,gy+gh*0.64];
  const traces=[
    {c:pal.channel1,z:z[0],amp:gh*0.28,per:gw*0.25,duty:.5,n:1.1},
    {c:pal.channel2,z:z[1],amp:gh*0.20,per:gw*0.125,duty:.25,n:1.7}
  ];
  clip(px,py,pw,ph);
  traces.forEach((t,ci)=>{
    const o=sc.channels[ci]; if(!o.visible) return;
    const col=mix(t.c,pal.background,(o.trace_brightness||100)/100);
    const pts=[]; const sgn=o.invert?-1:1;
    for(let i=0;i<=gw;i++){
      const ph0=((i+gw*0.04)%t.per)/t.per; let v;
      const edge=1.6/t.per; // rise/fall width
      if(ph0<t.duty) v = ph0<edge ? ph0/edge : 1; else v = ph0<t.duty+edge ? 1-(ph0-t.duty)/edge : 0;
      let ring=0; const dr=(ph0<t.duty? ph0 : ph0-t.duty)*t.per; if(dr<9) ring=Math.exp(-dr/3)*Math.sin(dr*1.7)*0.08*(ph0<t.duty?1:-1);
      pts.push([gx+i, t.z - sgn*(v*t.amp+ring*t.amp) + (R()-.5)*t.n]);
    }
    X.globalAlpha=(o.opacity==null?255:o.opacity)/255;
    if(sc.glow){ X.shadowColor=col; X.shadowBlur=4; }
    X.strokeStyle=col; X.fillStyle=col; X.lineWidth=o.width||1;
    if(sc.style==="points"){ pts.forEach((p,i)=>{ if(i%2===0) X.fillRect(Math.round(p[0]),Math.round(p[1]),1,1); }); }
    else {
      X.beginPath(); pts.forEach((p,i)=>i?X.lineTo(p[0],p[1]):X.moveTo(p[0],p[1])); X.stroke();
      if(sc.style==="envelope"){ X.globalAlpha*=.45; X.beginPath(); pts.forEach((p,i)=>i?X.lineTo(p[0],p[1]-2):X.moveTo(p[0],p[1]-2)); X.stroke(); X.beginPath(); pts.forEach((p,i)=>i?X.lineTo(p[0],p[1]+2):X.moveTo(p[0],p[1]+2)); X.stroke(); }
    }
    X.shadowBlur=0; X.globalAlpha=1;
  });
  /* dashed trigger lines */
  if(sc.show_trigger){ X.setLineDash([2,3]); X.strokeStyle=mix(pal.trigger||pal.channel1,pal.background,.5); X.beginPath(); X.moveTo(gx,z[0]-gh*0.14+.5); X.lineTo(gx+gw,z[0]-gh*0.14+.5); X.moveTo(gx+gw*0.25+.5,gy); X.lineTo(gx+gw*0.25+.5,gy+gh); X.stroke(); X.setLineDash([]); }
  X.restore();
  /* markers in the margins */
  if(sc.show_zero) [[z[0],pal.channel1,"1"],[z[1],pal.channel2,"2"]].forEach(m=>{ rect(e.x,Math.round(m[0]-5),9,11,m[1]); T(m[2],e.x+4.5,Math.round(m[0]-6),{size:11,color:pal.tag||ink(m[1]),align:"center",weight:"700"}); X.fillStyle=m[1]; X.fillRect(e.x+9,Math.round(m[0]),2,1); });
  if(sc.show_trigger){
    const tc=pal.trigger||pal.channel1;
    X.fillStyle=tc; X.beginPath(); X.moveTo(gx+gw*0.25-4,e.y+1); X.lineTo(gx+gw*0.25+4,e.y+1); X.lineTo(gx+gw*0.25,e.y+7); X.fill();
    X.beginPath(); const ty=z[0]-gh*0.14; X.moveTo(px+pw+6,ty-4); X.lineTo(px+pw+6,ty+4); X.lineTo(px+pw+1,ty); X.fill();
  }
}
function scopeParams(e,pal,col){
  const w=(e.width-4)/2, h=e.height;
  [[0,pal.channel1,"f19.9kHz","Vpp 4.13V"],[1,pal.channel2,"f40kHz","Vpp 3.3V"]].forEach(c=>{
    const x=e.x+c[0]*(w+4), fill=mix(c[1],pal.background,.14);
    rect(x,e.y,w,Math.min(h,24),fill,mix(c[1],pal.background,.5),2);
    const sz=Math.min(e.height>20?e.font:12,14), ty=e.y+(Math.min(h,24)-sz*1.15)/2;
    T(c[2],x+4,ty,{size:sz,color:c[1]}); T(c[3],x+w-4,ty,{size:sz,color:c[1],align:"right"});
  });
}
function scopeFooter(e,pal,col){
  const pw=(e.width-2*2-4)/2;
  [[0,pal.channel1,"f 20kHz","T 50us"],[1,pal.channel2,"f 40kHz","T 25us"]].forEach(c=>{
    const x=e.x+2+c[0]*(pw+4);
    rect(x,e.y+1,pw,Math.max(2,e.height-2),null,pal.grid);
    const sz=Math.min(e.font,14), ty=e.y+(e.height-sz*1.15)/2;
    T(c[2],x+3,ty,{size:sz,color:col}); T(c[3],x+pw/2,ty,{size:sz,color:col});
  });
}
function drawScope(){
  const pal=scopePal(); rect(0,0,320,240,pal.background);
  const order=S.elements.scope.map((e,i)=>i).sort((a,b)=>S.elements.scope[a].z-S.elements.scope[b].z||a-b);
  order.forEach(i=>{
    const e=S.elements.scope[i]; if(!e.visible) return; const col=scopeElColor(i,pal);
    if(i===0) status("scope",pal,col);
    else if(i===1) scopePlot(e,pal,col);
    else if(i===2) scopeFooter(e,pal,col);
    else if(i===6) scopeParams(e,pal,col);
    else if(i===7) T("CH1 DC x10   2V   20us",e.x,e.y+1,{size:e.font,color:col});
    else if(i===5) iconBox(e,col);
    else if(i===3) T("1.65 V",e.x,e.y,{size:e.font,color:col});
    else if(i===4) T("V",e.x,e.y,{size:e.font,color:col});
    else if(i===8) T("PREVIEW",e.x,e.y,{size:e.font,color:col});
  });
  softkeys("scope",pal,null);
}
function iconBox(e,col){ rect(e.x,e.y,e.width,e.height,null,col); X.strokeStyle=col; X.beginPath(); X.moveTo(e.x,e.y); X.lineTo(e.x+e.width,e.y+e.height); X.moveTo(e.x+e.width,e.y); X.lineTo(e.x,e.y+e.height); X.stroke(); }

/* ---- multimeter ---- */
function drawMeter(){
  const L=meterLook(), pal=scopePalForMeter(); const M=MODEL[S.model];
  rect(0,0,320,240,L.col.background);
  const els=S.elements.multimeter, ord=els.map((e,i)=>i).sort((a,b)=>els[a].z-els[b].z||a-b);
  const bg=L.col.background;
  ord.forEach(i=>{
    const e=els[i]; if(!e.visible) return;
    if(i===0) status("multimeter",pal,S.colors.foreground);
    else if(i===3){ bigText("0.0668",e,e.font,L.col.reading,L.font.reading,"center"); }
    else if(i===4){ T("V",e.x+e.width/2,e.y+(e.height-e.font*1.15)/2,{size:e.font,color:L.col.unit,fam:L.font.unit==="mono"?"mono":"ibm",align:"center"}); }
    else if(i===7){
      const sg=els[3]; T("V",sg.x,e.y-6,{size:30,color:L.col.function,weight:"500"}); T("∼",sg.x+20,e.y-6,{size:30,color:L.col.function});
      if(!V.dmmDial) T("RMS COM+V",e.x,e.y+1,{size:e.font,color:L.col.details,fam:L.font.details==="mono"?"mono":"ibm"});
    }
    else if(i===6){ /* the key cards take their colour from this element; no geometry */ }
    else if(i===2){
      if(V.dmmDial) return;
      const y=e.y, f=L.font, c=L.col, fm=k=>f[k]==="mono"?"mono":"ibm";
      T("Range "+M.range,e.x,y,{size:12,color:c.range,fam:fm("range")}); T("3.140Hz",e.x+e.width/2,y,{size:12,color:c.secondary,align:"center",fam:fm("secondary")}); T("AUTO",e.x+e.width,y,{size:12,color:c.mode,align:"right",fam:fm("mode")});
      hline(e.x,e.x+e.width,y+15,mix(L.palette.grid,bg,.8));
      const cw=e.width/3, names=[["MIN","0.0000V","minimum"],["MAX","0.0674V","maximum"],["AVG","0.0635V","average"]];
      names.forEach((n,k)=>{ T(n[0],e.x+k*cw,y+18,{size:12,color:c.stat_names,fam:fm("stat_names")}); T(n[1],e.x+k*cw,y+31,{size:14,color:c[n[2]],fam:fm(n[2])}); });
      const by=y+Math.max(24,Math.min(e.height-12,46)), n=40, bw=e.width/n;
      for(let k=0;k<n;k++){ X.fillStyle=k<M.lit*2?c.bar:mix(L.palette.grid,bg,.7); X.fillRect(Math.round(e.x+k*bw),by,Math.max(2,Math.floor(bw)-2),8); }
      if(!V.softkeys) M.scale.forEach((s,k)=>T(s,e.x+4+k*(e.width-10)/(M.scale.length-1),by+10,{size:12,color:c.scale_numbers,align:"center",fam:fm("scale_numbers")}));
    }
    else if(i===5) iconBox(e,L.palette.ink);
  });
  if(V.dmmDial) dial(L,M);
  softkeys("multimeter",pal,L);
}
function scopePalForMeter(){ return {panel:mix(S.colors.panel,S.colors.background,1),grid:S.colors.grid,accent:S.colors.accent,background:S.colors.background,foreground:S.colors.foreground,muted:S.colors.muted}; }
function dial(L,M){
  const cx=160, cy=100, r=68, a0=Math.PI*1.17, a1=Math.PI*1.83, c=L.col;
  const aw=L.style.arc==="bold"?4:2, tw_=L.style.ticks==="bold"?2:1;
  X.strokeStyle=c.arc; X.lineWidth=aw; X.beginPath(); X.arc(cx,cy,r,a0,a1); X.stroke();
  const n=M.scale.length-1;
  for(let k=0;k<=n*5;k++){ const a=a0+(a1-a0)*k/(n*5), maj=k%5===0, r2=r-(maj?9:5);
    X.strokeStyle=c.ticks; X.lineWidth=tw_; X.beginPath(); X.moveTo(cx+Math.cos(a)*r,cy+Math.sin(a)*r); X.lineTo(cx+Math.cos(a)*r2,cy+Math.sin(a)*r2); X.stroke();
    if(maj) T(M.scale[k/5],cx+Math.cos(a)*(r-16),cy+Math.sin(a)*(r-16)-6,{size:12,color:c.scale_numbers,align:"center",fam:L.font.scale_numbers==="mono"?"mono":"ibm"}); }
  const a=a0+(a1-a0)*0.03, nw=L.style.needle==="bold"?6:5;
  X.fillStyle=c.needle; X.beginPath(); X.moveTo(cx+Math.cos(a)*(r+3),cy+Math.sin(a)*(r+3)); X.lineTo(cx+Math.cos(a+1.57)*nw/2+Math.cos(a)*30,cy+Math.sin(a+1.57)*nw/2+Math.sin(a)*30); X.lineTo(cx+Math.cos(a-1.57)*nw/2+Math.cos(a)*30,cy+Math.sin(a-1.57)*nw/2+Math.sin(a)*30); X.fill();
  T("V",cx,cy-44,{size:12,color:c.scale_numbers,align:"center"});
  T("Range "+M.range,76,24,{size:12,color:c.range}); T("MANUAL",196,24,{size:12,color:c.mode});
}

/* ---- generator ---- */
function drawGenerator(){
  const pal=scopePalForMeter(), els=S.elements.generator, M=MODEL[S.model], C=S.colors;
  rect(0,0,320,240,C.background);
  const ord=els.map((e,i)=>i).sort((a,b)=>els[a].z-els[b].z||a-b);
  ord.forEach(i=>{
    const e=els[i]; if(!e.visible) return; const col=elColor("generator",i);
    if(i===0) status("generator",{panel:C.panel,accent:C.accent},col);
    else if(i===7) T("SET FREQUENCY",e.x,e.y,{size:e.font,color:col});
    else if(i===3) bigText("1.00000",e,e.font,col,"mono","left");
    else if(i===4) T("kHz",e.x+e.width/2,e.y+(e.height-e.font*1.15)/2,{size:e.font,color:col,align:"center"});
    else if(i===2){ T("Applied 1kHz",e.x,e.y,{size:e.font,color:col}); }
    else if(i===8){
      T("PREVIEW",e.x,e.y,{size:12,color:col,weight:"600"});
      const cy=e.y+e.height*0.55, amp=Math.max(4,e.height*0.22); clip(e.x,e.y,e.width,e.height); X.strokeStyle=col; X.lineWidth=1.3; X.beginPath();
      for(let k=0;k<=e.width;k++){ const y=cy-Math.sin(k/e.width*Math.PI*2*0.9+0.5)*amp; k?X.lineTo(e.x+k,y):X.moveTo(e.x+k,y); } X.stroke(); X.restore();
      if(e.height>=56) T(M.gen,e.x,e.y+e.height-14,{size:12,color:C.muted});
    }
    else if(i===6){ /* key cards: colour only */ }
    else if(i===1) rect(e.x,e.y,e.width,e.height,null,C.grid);
    else if(i===5) iconBox(e,col);
  });
  softkeys("generator",pal,null);
}

/* ---- settings menu ---- */
function drawMenu(){
  const pal=scopePal(); rect(0,0,320,240,pal.background);
  status("scope",pal,pal.foreground);
  rect(8,24,304,176,pal.panel,pal.grid,4);
  T("CHANNEL",19,31,{size:15,color:pal.accent,weight:"600"}); T("1/2",300,32,{size:12,color:pal.muted,align:"right"});
  const rows=[["Channel","CH1"],["Enabled",null],["Coupling","DC"],["Probe","10:1"],["Scale / div","2V"]];
  rows.forEach((r,k)=>{ const y=52+k*28;
    if(k===0){ rect(14,y,292,26,pal.grid,pal.accent,3); }
    T(r[0],24,y+6,{size:14,color:pal.foreground});
    if(r[1]) T(r[1],296,y+6,{size:14,color:k===0?pal.accent:pal.foreground,align:"right"});
    else { rect(262,y+5,34,17,pal.accent,null,8); X.fillStyle=pal.foreground; X.beginPath(); X.arc(288,y+13.5,6,0,7); X.fill(); }
  });
  for(let i=0;i<4;i++){ rect(2+80*i,208,76,30,pal.panel,pal.grid,2); if(i===3) T("Back",6,211,{size:12,color:pal.foreground}); }
}

/* ---- selection overlay + hit testing ---- */
function curMode(){ return S.screen==="scope"?"scope":S.screen==="generator"?"generator":S.screen==="menu"?null:"multimeter"; }
function unusedFor(mode,i){
  /* Elements the firmware does not lay out for that screen (editing them has no effect on device). */
  if(mode==="multimeter") return i===1||i===8; /* waveform, preview */
  if(mode==="generator") return i===1; /* waveform */
  if(mode==="scope") return i===3||i===4||i===8; /* reading, unit, preview */
  return false;
}

function overlay(){
  /* Selection rectangles / resize handles intentionally not drawn on the device preview. */
}
function hitTest(x,y){
  const m=curMode(); if(!m) return null;
  const els=S.elements[m]; const ord=els.map((e,i)=>i).sort((a,b)=>els[b].z-els[a].z||b-a);
  for(const i of ord){ const e=els[i]; if(!e.visible||unusedFor(m,i)) continue; if(x>=e.x&&x<e.x+e.width&&y>=e.y&&y<e.y+e.height) return i; }
  return null;
}
function drawAll(ctx){
  X=ctx; X.imageSmoothingEnabled=false;
  const s=S.screen;
  if(s==="scope") drawScope(); else if(s==="menu") drawMenu(); else if(s==="generator") drawGenerator(); else { V.dmmDial = s==="dmm-analog"; drawMeter(); }
  overlay();
}
