import {before,after,test} from 'node:test';
import assert from 'node:assert/strict';
import {startHarness,eventually} from './browser-harness.mjs';

let harness;
before(async()=>{harness=await startHarness();},{timeout:60000});
after(async()=>{await harness?.close();});

function tone(){
  const rate=24000, data=Buffer.alloc(44+rate*2);
  data.write("RIFF");data.writeUInt32LE(data.length-8,4);data.write("WAVEfmt ",8);
  data.writeUInt32LE(16,16);data.writeUInt16LE(1,20);data.writeUInt16LE(1,22);
  data.writeUInt32LE(rate,24);data.writeUInt32LE(rate*2,28);data.writeUInt16LE(2,32);
  data.writeUInt16LE(16,34);data.write("data",36);data.writeUInt32LE(data.length-44,40);
  for(let i=0;i<rate;i++)data.writeInt16LE(Math.round(4000*Math.sin(i*2*Math.PI*480/rate)),44+2*i);
  return data.toString("base64");
}
test("Architect: one native 720s track, seek, pause, resume, cache and end without another cue request",{timeout:50000},async t=>{
  const context=await harness.browser.newContext({viewport:{width:390,height:844}});
  t.after(()=>context.close());
  const page=await context.newPage();
  await page.goto(harness.origin+"/emocion?ritmo=arquitecto");
  await page.getByText("Importar guía de voz · JSON").click();
  const input=page.locator('input[type="file"]');
  const file=track=>({name:"guia.json",mimeType:"application/json",buffer:Buffer.from(JSON.stringify({schema:"fh.isabella.c.1",track,clips:Array(7).fill(tone())}))});
  await input.setInputFiles(file(7));
  await page.getByText("Elige el JSON de Isabella C para Arquitecto.").waitFor();
  await input.setInputFiles(file(9));
  const start=page.getByRole('button',{name:"Reproducir con Isabella C"});
  await start.click();
  const audio=page.locator('article audio');
  await eventually(async()=>assert.ok(await audio.evaluate(el=>el.currentTime>0 && !el.paused && el.duration===720)));
  const src=await audio.evaluate(el=>el.currentSrc);
  assert.ok(src.startsWith("blob:"));
  await page.getByRole("button",{name:"Pausar",exact:true}).click();
  await page.getByRole("button",{name:"Reanudar",exact:true}).click();
  for(const [i,time] of [121,241,421,541,661].entries()){
    await audio.evaluate((el,v)=>{el.currentTime=v},time);
    await page.getByRole('heading',{name:new RegExp((i+2)+' de 6')}).waitFor();
    assert.equal(await audio.evaluate(el=>el.currentSrc),src);
    assert.equal(await audio.evaluate(el=>el.paused),false);
  }
  await audio.evaluate(el=>{el.currentTime=719.5});
  await page.getByRole('heading',{name:'Práctica terminada'}).waitFor();
  await page.reload();
  await start.waitFor();
  await page.getByText("Administrar voz").click();
  await page.getByRole("button",{name:"Quitar guía de este navegador"}).click();
  await page.getByText("Importar guía de voz · JSON").waitFor();
});

test("Architect: one gesture prepares seven clips and starts without a popup",{timeout:50000},async t=>{
  const context=await harness.browser.newContext({viewport:{width:390,height:844}});
  t.after(()=>context.close());
  const page=await context.newPage();
  const privateOrigin="https://voice-fixture.chatgpt.site";
  const fixture={schema:"fh.isabella.c.1",track:9,clips:Array(7).fill(tone())};
  await page.route(privateOrigin+"/frequency-healer/arquitecto/bridge",route=>route.fulfill({
    contentType:"text/html",body:`<script>
      window.onmessage=e=>{
        if(e.source!==parent||e.data.type!=='fh-start')return;
        parent.postMessage({type:'fh-pack',nonce:e.data.nonce,pack:${JSON.stringify(fixture)}},e.origin);
      };
      parent.postMessage({type:'fh-ready'},${JSON.stringify(harness.origin)});
    </script>`
  }));
  await page.goto(harness.origin+"/emocion?ritmo=arquitecto#atenea="+encodeURIComponent(privateOrigin));
  await page.getByRole('radio',{name:'Resonancia geométrica · 432 + 648 Hz'}).check();
  await page.getByRole("button",{name:"Iniciar con Isabella C"}).click();
  const audio=page.locator("article audio");
  await eventually(async()=>assert.ok(await audio.evaluate(el=>!el.loop&&!el.paused&&el.duration===720&&el.currentTime>0)));
  assert.ok(await page.getByRole('radio',{name:'Resonancia geométrica · 432 + 648 Hz'}).isDisabled());
  assert.equal(context.pages().length,1);
  assert.equal(await page.locator("iframe[title*='Isabella']").count(),0);
});
