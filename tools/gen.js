const {chromium}=require('playwright'); const fs=require('fs');
(async()=>{
 const b=await chromium.launch(); const pg=await b.newPage();
 const errs=[]; pg.on('pageerror',e=>errs.push(e.message));
 await pg.goto('file:///home/claude/studio/dist/OpenOSC-Theme-Studio.html');
 const out=await pg.evaluate(()=>{
  const R=(a,b)=>Math.floor(Math.random()*(b-a+1))+a, pick=a=>a[R(0,a.length-1)];
  const res=[]; 
  for(let n=0;n<120;n++){
    S=newState(); S.layout=pick(["cards","compact","legacy"]); S.elements=elementsFor(S.layout);
    const p=pick(PRESETS); PALETTE_KEYS.forEach(k=>S.colors[k]=n%3?p.c[k]:("#"+("00000"+R(0,0xffffff).toString(16)).slice(-6)).toUpperCase());
    MODES.forEach(m=>S.elements[m].forEach((e,i)=>{
      if(Math.random()<.6){ e.width=R(1,320); e.height=R(1,240); e.x=R(0,320-e.width>319?319:320-e.width); e.y=R(0,240-e.height>239?239:240-e.height); }
      if(Math.random()<.5) e.font=pick(FONTS); e.visible=i===5?false:Math.random()<.7; e.z=R(0,9);
      if(Math.random()<.4) e.color=("#"+("00000"+R(0,0xffffff).toString(16)).slice(-6)).toUpperCase();
    }));
    if(Math.random()<.6){ S.plotTouched=true; S.plot.grid=pick(["full","major","axes","none"]); S.plot.style=pick(["vectors","points","envelope"]); S.plot.interpolation=pick(["linear","sinc","spline"]); S.plot.grid_brightness=R(0,10)*10; S.plot.glow=Math.random()<.5; S.square_grid=Math.random()<.5; S.plot.channels[0].width=R(1,3); S.plot.channels[1].trace_brightness=R(1,10)*10; }
    const v=validate(); const txt=themeJson();
    // roundtrip
    const back=importTheme(txt); let rt=true;
    MODES.forEach(m=>S.elements[m].forEach((e,i)=>{ const f=back.elements[m][i]; ["x","y","width","height","visible","font","z"].forEach(k=>{ if(f[k]!==e[k]) rt=false; }); if((f.color||null)!==(e.color||null)){ /* custom equal to auto becomes auto: ok */ if(!(e.color&&e.color===S.colors[autoRole(S.layout,m,i)])) rt=false; } }));
    res.push({txt,errs:v.err.length,bytes:txt.length,rt});
  }
  return res;
 });
 out.forEach((o,i)=>fs.writeFileSync(`/home/claude/studio/tools/gen/t${String(i).padStart(3,'0')}.json`,o.txt));
 console.log('count',out.length,'validate errors',out.filter(o=>o.errs).length,'roundtrip fails',out.filter(o=>!o.rt).length,'max bytes',Math.max(...out.map(o=>o.bytes)),'pageerrors',errs);
 await b.close();
})();
