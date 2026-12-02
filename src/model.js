"use strict";
/* ===== OpenOSC Theme Studio - model: defaults, state, validation, JSON ===== */
const DEF = /*@DEFAULTS@*/{};
const ELS = ["status","waveform","measurements","reading","unit","icon","parameters","details","preview"];
const MODES = ["scope","multimeter","generator"];
const FONTS = [12,14,24,32,40,56,64];
const Z_MAX = 9;
const ELNAME = {status:"Status bar / state pill",waveform:"Waveform plot",measurements:"Footer / statistics",reading:"Main reading",unit:"Unit",icon:"Custom icon (BMP)",parameters:"Parameter cards / range row",details:"Details line",preview:"Preview"};
const ELHINT = {
  scope:{status:"RUN/HOLD pill and the top bar",waveform:"Plot with grid, traces and markers",measurements:"Two-panel readout footer (under the soft-keys)",parameters:"CH1 / CH2 measurement cards",details:"Compact-layout info line",reading:"Not used by the scope",unit:"Not used by the scope",preview:"Not used by the scope",icon:"Needs a BMP file on the device"},
  multimeter:{status:"LIVE pill and the top bar",waveform:"Not used by the multimeter",measurements:"MIN / MAX / AVG and the bar graph",reading:"The big number",unit:"Unit badge (V, A, Ω ...)",parameters:"Range / secondary / AUTO row",details:"Function sign and jack text",preview:"Not used by the multimeter",icon:"Needs a BMP file on the device"},
  generator:{status:"OFF/ON pill and the top bar",waveform:"Not used by the generator",measurements:"'Applied ...' line",reading:"Frequency value",unit:"Frequency unit",parameters:"Parameter row",details:"'SET FREQUENCY' title",preview:"Waveform preview block",icon:"Needs a BMP file on the device"}
};
const PALETTE_KEYS = ["background","foreground","accent","grid","channel1","channel2","panel","muted","generator","math","reference","cursor"];
const PALETTE_LABEL = {background:"Background",foreground:"Text",accent:"Accent / selection",grid:"Grid & lines",channel1:"CH1",channel2:"CH2",panel:"Panels / menus",muted:"Secondary text",generator:"Generator",math:"MATH",reference:"Reference",cursor:"Cursors"};
const STOCK = {background:"#0B1120",foreground:"#E2E8F0",accent:"#38BDF8",grid:"#243449",channel1:"#FACC15",channel2:"#38BDF8",panel:"#132034",muted:"#94A3B8",generator:"#FB923C",math:"#4ADE80",reference:"#A78BFA",cursor:"#E2E8F0"};
const PRESETS = [
 {n:"Stock (dark navy)",c:STOCK},
 {n:"High contrast",c:{background:"#000000",foreground:"#FFFFFF",accent:"#00FF9C",grid:"#404040",channel1:"#FFFF00",channel2:"#00E5FF",panel:"#141414",muted:"#C8C8C8",generator:"#FF9F1C",math:"#FF4DFF",reference:"#B8B8FF",cursor:"#FFFFFF"}},
 {n:"Daylight (light)",c:{background:"#F8FAFC",foreground:"#0F172A",accent:"#1D4ED8",grid:"#CBD5E1",channel1:"#B45309",channel2:"#0369A1",panel:"#E2E8F0",muted:"#475569",generator:"#C2410C",math:"#047857",reference:"#6D28D9",cursor:"#0F172A"}},
 {n:"Amber night",c:{background:"#0D0800",foreground:"#FFC46B",accent:"#FFD27A",grid:"#3D2A10",channel1:"#FFB238",channel2:"#FF6B3D",panel:"#1F1405",muted:"#A87A3A",generator:"#FF8A3D",math:"#FDE047",reference:"#E9E3D3",cursor:"#FFF1D6"}},
 {n:"Matrix green",c:{background:"#020B04",foreground:"#B7F7C4",accent:"#22FF77",grid:"#0F3A1E",channel1:"#B6FF3B",channel2:"#2EE6D6",panel:"#07200F",muted:"#4F9F68",generator:"#FFB347",math:"#FF5FD2",reference:"#9AA8FF",cursor:"#E6FFE9"}},
 {n:"Ocean",c:{background:"#06121F",foreground:"#D6ECFF",accent:"#4CC9F0",grid:"#17324D",channel1:"#FFD166",channel2:"#06D6A0",panel:"#0C2236",muted:"#7FA3C4",generator:"#FF8FAB",math:"#C77DFF",reference:"#CDB4DB",cursor:"#FFFFFF"}},
 {n:"Solarized dark",c:{background:"#002B36",foreground:"#EEE8D5",accent:"#268BD2",grid:"#0F4452",channel1:"#B58900",channel2:"#2AA198",panel:"#073642",muted:"#93A1A1",generator:"#CB4B16",math:"#859900",reference:"#6C71C4",cursor:"#FDF6E3"}},
 {n:"Paper",c:{background:"#EFEADB",foreground:"#1C1C1A",accent:"#1F4E8C",grid:"#C9C0A8",channel1:"#B5601C",channel2:"#1F6F8B",panel:"#E1DAC6",muted:"#645D50",generator:"#C0262D",math:"#3B7A3B",reference:"#6A4C93",cursor:"#1C1C1A"}},
 {n:"Midnight violet",c:{background:"#0F0A1E",foreground:"#EDE7FF",accent:"#B388FF",grid:"#2A1F4D",channel1:"#FFE066",channel2:"#5CE1E6",panel:"#1A1233",muted:"#9C8FC4",generator:"#FF7AA2",math:"#7CFFB2",reference:"#FFB3C7",cursor:"#FFFFFF"}},
 {n:"Retro LCD",c:{background:"#AEBB8A",foreground:"#1D2A12",accent:"#2F4A1C",grid:"#8F9C6E",channel1:"#1D2A12",channel2:"#3F5A2A",panel:"#9DAA7B",muted:"#4A5C34",generator:"#2F4A1C",math:"#506B34",reference:"#6B7F4B",cursor:"#1D2A12"}}
];
/* swatches of the firmware's ColorCatalog (named colours for settings.json) */
const SWATCH = {white:"#F8FAFC",silver:"#CBD5E1",gray:"#8B95A5",graphite:"#3A4352",black:"#000000",navy:"#0B1220",amber:"#FFB238",orange:"#FF7A3D",yellow:"#FDE047",red:"#F87171",green:"#4ADE80",cyan:"#22D3EE",sky:"#38BDF8",blue:"#3B82F6",violet:"#A78BFA",paper:"#E9E3D3"};
const SCOPE_SCHEMES = {
 current:null,
 high_contrast:{background:"#000000",panel:"#141414",text:"#FFFFFF",secondary:"#C8C8C8",grid:"#404040",channel1:"#FFFF00",channel2:"#00E5FF",math:"#FF4DFF",reference:"#B8B8FF",cursor:"#FFFFFF",selection:"#00FF9C"},
 daylight:{background:"#F8FAFC",panel:"#E2E8F0",text:"#0F172A",secondary:"#475569",grid:"#CBD5E1",channel1:"#B45309",channel2:"#0369A1",math:"#047857",reference:"#6D28D9",cursor:"#0F172A",selection:"#1D4ED8"},
 amber:{background:"#0D0800",panel:"#1F1405",text:"#FFC46B",secondary:"#A87A3A",grid:"#3D2A10",channel1:"#FFB238",channel2:"#FF6B3D",math:"#FDE047",reference:"#E9E3D3",cursor:"#FFF1D6",selection:"#FFD27A"}
};
const SCOPE_ROLES = [["background","Background"],["panel","Panels"],["text","Text"],["secondary","Secondary text"],["grid","Grid"],["channel1","CH1"],["channel2","CH2"],["math","MATH"],["reference","Reference"],["cursor","Cursors"],["trigger","Trigger marks"],["selection","Selection"],["readout","Readouts"],["tag_text","Tag text"]];
/* DMM roles: t = what can be set. c colour, f font list, s style list */
const METER_ROLES = [
 ["background","Background",{}],["reading","Reading",{f:["ibm","mono","segment"]}],["unit","Unit",{f:["ibm","mono"]}],["function","Function sign",{}],
 ["arc","Dial arc",{s:["thin","bold"]}],["ticks","Dial ticks",{s:["thin","bold"]}],["scale_numbers","Scale numbers",{f:["ibm","mono"]}],["needle","Needle",{s:["thin","bold"]}],
 ["stat_names","Stat names",{f:["ibm","mono"]}],["minimum","MIN value",{f:["ibm","mono"]}],["maximum","MAX value",{f:["ibm","mono"]}],["average","AVG value",{f:["ibm","mono"]}],
 ["range","Range / REL",{f:["ibm","mono"]}],["secondary","Secondary",{f:["ibm","mono"]}],["mode","AUTO / MANUAL",{f:["ibm","mono"]}],["details","Info line",{f:["ibm","mono"]}],
 ["bar","Bar / trend",{}],["card_active","Card sign lit",{}],["card_inactive","Card signs",{}],["card_text","Card text",{f:["ibm","mono"]}],["card_selection","Card frame",{}]
];
const METER_PALETTES = {dark:null,amber:{background:"#0C0905",ink:"#FFB238",muted:"#A0702C",accent:"#FFD27A",grid:"#3A2A12",needle:"#FF7A3D"},paper:{background:"#E9E3D3",ink:"#1C1C1A",muted:"#645D50",accent:"#1F4E8C",grid:"#B5AB95",needle:"#C0262D"}};
/* the firmware's Hybrid DMM preset (MeterAppearanceCatalog::hybrid) */
const HYBRID = {background:{c:"black"},reading:{c:"amber",f:"ibm"},unit:{c:"amber",f:"ibm"},function:{c:"white"},arc:{c:"white"},ticks:{c:"white"},scale_numbers:{c:"white"},needle:{c:"orange",s:"bold"},stat_names:{c:"gray"},minimum:{c:"silver"},maximum:{c:"silver"},average:{c:"silver"},range:{c:"gray"},secondary:{c:"silver"},mode:{c:"sky"},details:{c:"gray"},bar:{c:"amber"},card_active:{c:"cyan"},card_inactive:{c:"gray"},card_text:{c:"silver"},card_selection:{c:"cyan"}};

const hex2 = n => ("0"+n.toString(16)).slice(-2);
const numHex = n => "#"+("00000"+(n>>>0).toString(16)).slice(-6).toUpperCase();
const isHex = s => typeof s==="string" && /^#[0-9a-fA-F]{6}$/.test(s);
const clone = o => JSON.parse(JSON.stringify(o));

/* ---- auto colour roles: a stock colour in the firmware's defaults maps to a palette colour ---- */
const AUTO_ROLE = {"E2E8F0":"foreground","38BDF8":"accent","FACC15":"channel1","FB923C":"generator"};
function autoRole(layout, mode, i){ return AUTO_ROLE[numHex(DEF[layout][mode][i].color).slice(1)] || "foreground"; }
function elementsFor(layout){
  const out = {};
  MODES.forEach(m => out[m] = DEF[layout][m].map(e => ({x:e.x,y:e.y,width:e.width,height:e.height,visible:e.visible,font:e.font,z:e.z,color:null,icon:""})));
  return out;
}
function defaultPlot(){
  const ch = () => ({position_permille:500,gain_percent:100,width:1,opacity:255,visible:true,invert:false,trace_brightness:100,grade:"off"});
  return {mode:"yt",style:"vectors",grid:"full",math:"off",reduction:"peak",interpolation:"sinc",zoom:1,zoom_out:1,pan_ppb:0,pan_permille:0,persistence_ms:0,averaging:1,lock_trigger:true,show_trigger:true,show_zero:true,glow:false,peak_hold:false,show_scale:true,grid_brightness:100,
    fft:{channel:0,window:"hann",scale:"dbfs",remove_dc:true},counter:{source:0,average:1,ppm:0},channels:[ch(),ch()],cursors:{time:false,voltage:false,channel:0,a_x:250,b_x:750,a_y:250,b_y:750}};
}
function newState(){
  return {
    model:"zt703s", screen:"scope", layout:"cards", colors:clone(STOCK), elements:elementsFor("cards"),
    plot:defaultPlot(), plotTouched:false, square_grid:false,
    scopeApp:{scheme:"current",roles:{}},
    meterApp:{preset:"custom",face:"ibm",palette:"dark",roles:{}},
    sel:{mode:"scope",i:1}, name:"My theme"
  };
}
let S = newState();

/* ---- effective colour of an element (auto -> palette role) ---- */
function elColor(mode, i, pal){
  const e = S.elements[mode][i];
  if (e.color) return e.color;
  return (pal||S.colors)[autoRole(S.layout, mode, i)];
}

/* ---- validation, mirrors ThemeParser ---- */
function validate(){
  const err=[], warn=[];
  PALETTE_KEYS.forEach(k=>{ if(!isHex(S.colors[k])) err.push("Colour '"+PALETTE_LABEL[k]+"' is not #RRGGBB."); });
  MODES.forEach(m=>S.elements[m].forEach((e,i)=>{
    const id=m+"/"+ELS[i];
    const num=(v,lo,hi,n)=>{ if(!Number.isInteger(v)||v<lo||v>hi) err.push(id+": "+n+" must be "+lo+".."+hi+"."); };
    num(e.x,0,319,"x"); num(e.y,0,239,"y"); num(e.width,1,320,"width"); num(e.height,1,240,"height");
    if(e.x+e.width>320) err.push(id+": x + width exceeds the 320 px screen.");
    if(e.y+e.height>240) err.push(id+": y + height exceeds the 240 px screen.");
    if(FONTS.indexOf(e.font)<0) err.push(id+": font size "+e.font+" is not allowed.");
    num(e.z,0,Z_MAX,"z-order");
    if(e.color && !isHex(e.color)) err.push(id+": colour is not #RRGGBB.");
    if(i===5 && e.visible){
      if(!/^\/openosc\/UI\/[^\0]*\.bmp$/i.test(e.icon) || e.icon.indexOf("..")>=0 || e.icon.length>=64) err.push(id+": icon path must be /openosc/UI/<name>.bmp (under 64 characters).");
      else warn.push(id+": the BMP file must exist on the device (max 64x64, 32 KB, 16/24/32-bit, bottom-up) or the whole theme is rejected.");
    }
  }));
  return {err,warn};
}

/* ---- theme.json ---- */
function buildPlot(){
  const p = clone(S.plot);
  if (S.square_grid) p.square_grid = true; else delete p.square_grid;
  return p;
}
function themeObject(){
  const o = {schema:1,palette_revision:1,layout:S.layout};
  if (S.plotTouched) o.plot = buildPlot();
  o.colors = {}; PALETTE_KEYS.forEach(k=>o.colors[k]=S.colors[k].toUpperCase());
  MODES.forEach(m=>{
    o[m] = S.elements[m].map((e,i)=>{
      const b = DEF[S.layout][m][i], r = {id:ELS[i]};
      if(e.x!==b.x) r.x=e.x; if(e.y!==b.y) r.y=e.y;
      if(e.width!==b.width) r.width=e.width; if(e.height!==b.height) r.height=e.height;
      if(e.visible!==b.visible) r.visible=e.visible;
      if(e.font!==b.font) r.font=e.font;
      if(e.z!==b.z) r.z=e.z;
      if(e.color) r.color=e.color.toUpperCase();
      if(i===5 && e.icon) r.icon=e.icon;
      return r;
    });
  });
  return o;
}
function jstr(v){ return JSON.stringify(v); }
function themeJson(){
  const o = themeObject(), L=[];
  L.push("{");
  L.push('  "schema": 1,'); L.push('  "palette_revision": 1,'); L.push('  "layout": '+jstr(o.layout)+",");
  if(o.plot){ L.push('  "plot": '+JSON.stringify(o.plot,null,2).split("\n").join("\n  ")+","); }
  L.push('  "colors": {');
  L.push(PALETTE_KEYS.map(k=>'    '+jstr(k)+': '+jstr(o.colors[k])).join(",\n"));
  L.push("  },");
  MODES.forEach((m,mi)=>{
    L.push('  '+jstr(m)+': [');
    L.push(o[m].map(r=>'    '+jstr(r).replace(/,"/g,', "').replace(/":/g,'": ').replace(/^\{"/,'{ "').replace(/\}$/,' }')).join(",\n"));
    L.push("  ]"+(mi<2?",":""));
  });
  L.push("}");
  return L.join("\n")+"\n";
}
const THEME_MAX = 10240;

/* ---- import an existing theme.json ---- */
function importTheme(text){
  const j = JSON.parse(text);
  if(j.schema!==1) throw new Error("Not an OpenOSC theme file (schema must be 1).");
  const n = newState();
  n.layout = ["cards","compact","legacy"].indexOf(j.layout)>=0 ? j.layout : "cards";
  n.elements = elementsFor(n.layout);
  if(j.colors) PALETTE_KEYS.forEach(k=>{ if(isHex(j.colors[k])) n.colors[k]=j.colors[k].toUpperCase(); });
  if(!j.colors || !isHex(j.colors.math)) n.colors.math = (n.colors.accent===n.colors.channel1||n.colors.accent===n.colors.channel2)?STOCK.math:n.colors.accent;
  if(!j.colors || !isHex(j.colors.cursor)) n.colors.cursor = n.colors.foreground;
  MODES.forEach(m=>{
    (j[m]||[]).forEach(r=>{
      const i = ELS.indexOf(r.id); if(i<0) return; const e=n.elements[m][i];
      ["x","y","width","height","font","z"].forEach(k=>{ if(Number.isInteger(r[k])) e[k]=r[k]; });
      if(typeof r.visible==="boolean") e.visible=r.visible;
      if(isHex(r.color)) e.color=r.color.toUpperCase();
      if(typeof r.icon==="string") e.icon=r.icon;
    });
    n.elements[m].forEach((e,i)=>{ if(e.color && e.color===n.colors[autoRole(n.layout,m,i)].toUpperCase()) e.color=null; });
  });
  if(j.plot && typeof j.plot==="object"){
    n.plot = Object.assign(defaultPlot(), clone(j.plot)); n.plotTouched = true;
    n.square_grid = !!j.plot.square_grid; delete n.plot.square_grid;
    if(!Array.isArray(n.plot.channels)||n.plot.channels.length!==2) n.plot.channels=defaultPlot().channels;
  }
  n.model=S.model; n.screen=S.screen;
  return n;
}

/* ---- settings.json (scope.appearance + multimeter.appearance) ---- */
function scopeAppearanceObj(){
  const a = S.scopeApp, out = {};
  if(a.scheme!=="current") out.scheme=a.scheme;
  const roles = {}; Object.keys(a.roles).forEach(k=>{ if(a.roles[k]) roles[k]=a.roles[k].toLowerCase(); });
  if(Object.keys(roles).length) out.roles=roles;
  return Object.keys(out).length ? out : null;
}
function meterAppearanceObj(){
  const out = {}; const r = S.meterApp.roles;
  Object.keys(r).forEach(k=>{
    const v=r[k], o={};
    if(v.c) o.color = v.c.charAt(0)==="#" ? v.c.toLowerCase() : v.c;
    if(v.f) o.font=v.f; if(v.s) o.style=v.s;
    if(Object.keys(o).length) out[k]=o;
  });
  return Object.keys(out).length ? out : null;
}
function settingsPatch(){ /* the parts of settings.json this tool controls */
  return {scope:scopeAppearanceObj(), meter:{face:S.meterApp.face,palette:S.meterApp.palette,appearance_preset:S.meterApp.preset,appearance:meterAppearanceObj()}};
}
function mergeSettings(baseText){
  let root;
  if(baseText){ root = JSON.parse(baseText); if(root.schema!==1) throw new Error("This does not look like an OpenOSC settings.json (schema must be 1)."); }
  else root = {schema:1};
  const p = settingsPatch();
  root.scope = root.scope && typeof root.scope==="object" ? root.scope : {};
  root.multimeter = root.multimeter && typeof root.multimeter==="object" ? root.multimeter : {};
  if(p.scope) root.scope.appearance = p.scope; else delete root.scope.appearance;
  const m = root.multimeter;
  m.face=p.meter.face; m.palette=p.meter.palette; m.appearance_preset=p.meter.appearance_preset;
  if(p.meter.appearance && p.meter.appearance_preset==="custom") m.appearance=p.meter.appearance; else delete m.appearance;
  if(!Object.keys(root.scope).length) delete root.scope;
  return JSON.stringify(root);
}
const SETTINGS_MAX = 4528;
