const {chromium}=require('playwright'); const fs=require('fs');
(async()=>{ const b=await chromium.launch(); const pg=await b.newPage();
 await pg.goto('file:///home/claude/studio/dist/OpenOSC-Theme-Studio.html');
 const r=await pg.evaluate(()=>{ S=newState(); S.plotTouched=true; S.square_grid=true; S.plot.glow=true; S.plot.channels.forEach(c=>{c.width=3;c.trace_brightness=50;c.opacity=200;c.invert=true;});
  S.elements.scope[5].icon="/openosc/UI/a.bmp";
  MODES.forEach(m=>S.elements[m].forEach((e,i)=>{ e.x=(DEF.cards[m][i].x+1)%100; e.y=(DEF.cards[m][i].y+1)%100; e.width=101+i; e.height=99-i; e.font=(e.font===12?14:12); e.visible=i!==5; e.z=(e.z+1)%10; e.color="#ABCDEF"; }));
  return themeJson(); });
 fs.writeFileSync('gen_worst.json',r); await b.close(); console.log(r.length); })();
