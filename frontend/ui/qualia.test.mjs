import {before,after,test} from 'node:test';
import assert from 'node:assert/strict';
import {startHarness,observeBrowser,eventually} from './browser-harness.mjs';
let harness;
before(async()=>{harness=await startHarness();},{timeout:60000});
after(async()=>{await harness?.close();},{timeout:15000});
test('Qualia mobile: existing navigation, deterministic model, six observations and no audio', {timeout:60000},async t=>{
  const context=await harness.browser.newContext({viewport:{width:390,height:844},reducedMotion:'reduce'});
  t.after(()=>context.close());await context.addInitScript(observeBrowser);
  const page=await context.newPage();page.setDefaultTimeout(8000);
  await page.goto(harness.origin+'/laboratorio-cimatico');
  await page.getByRole('button',{name:'Qualia Lab',exact:true}).click();
  await page.getByRole('heading',{name:'Qualia Lab',exact:true}).waitFor();
  const metric=page.getByLabel('Orden global',{exact:true});
  assert.equal(await metric.textContent(),'0.060');
  await page.getByRole('button',{name:'Acoplados',exact:true}).click();
  assert.ok(Number(await metric.textContent())>.98);
  const order=await metric.textContent();
  await page.getByRole('button',{name:'Calcular patrón',exact:true}).click();
  assert.equal(await metric.textContent(),order);
  await page.getByRole('button',{name:'Comparar condiciones',exact:true}).click();
  await page.getByRole('button',{name:'Preparar comparación',exact:true}).click();
  for(let i=0;i<6;i++){
    await page.getByRole('button',{name:'Mostrar condición',exact:true}).click();
    await page.getByRole('button',{name:'Finalizar exposición',exact:true}).click();
    await page.getByLabel('Observación sensorial',{exact:true}).fill('prueba sintética');
    await page.getByRole('button',{name:'Registrar observación',exact:true}).click();
  }
  await page.getByRole('button',{name:'Revelar y revisar',exact:true}).click();
  await page.getByRole('heading',{name:'Resumen descriptivo',exact:true}).waitFor();
  const download=page.waitForEvent('download');
  await page.getByRole('button',{name:'Exportar ficha JSON',exact:true}).click();
  assert.ok((await download).suggestedFilename().startsWith('atenea-qualia-'));
  assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
  assert.equal((await page.evaluate(()=>window.__fhUI.snapshot())).contexts.length,0);
  await page.getByRole('button',{name:'Diseño inverso y color',exact:true}).click();
  await page.getByRole('heading',{name:'Diseña el patrón',exact:true}).waitFor();
});

test('Qualia mobile exploration: advancing phases, pause, audible tone and cleanup on comparison',{timeout:60000},async t=>{
  const context=await harness.browser.newContext({viewport:{width:390,height:844},reducedMotion:'reduce'});
  t.after(()=>context.close());await context.addInitScript(observeBrowser);
  const page=await context.newPage();page.setDefaultTimeout(8000);
  await page.goto(harness.origin+'/laboratorio-cimatico?area=qualia');
  const snap=()=>page.evaluate(()=>window.__fhUI.snapshot());
  const step=()=>page.getByTestId('qualia-step').textContent();
  assert.equal((await snap()).contexts.length,0);
  await page.getByRole('button',{name:'Acoplados',exact:true}).click();
  await page.getByRole('button',{name:'Animar desde el inicio',exact:true}).click();
  await eventually(async()=>assert.ok(parseInt(await step(),10)>0&&parseInt(await step(),10)<500));
  await page.getByRole('button',{name:'Pausar movimiento',exact:true}).click();
  const paused=await step();await new Promise(r=>setTimeout(r,150));assert.equal(await step(),paused);
  await page.getByRole('button',{name:'Continuar movimiento',exact:true}).click();
  await eventually(async()=>assert.ok(parseInt(await step(),10)>parseInt(paused,10)));
  await page.getByRole('button',{name:'Pausar movimiento',exact:true}).click();
  await page.getByRole('button',{name:'Ver resultado fijo',exact:true}).click();
  assert.match(await step(),/^500/);
  await page.getByRole('button',{name:'432 Hz',exact:true}).click();
  await page.getByRole('button',{name:'Reproducir sonido',exact:true}).click();
  await eventually(async()=>{const a=(await snap()).contexts[0];assert.equal(a.state,'running');assert.ok(a.oscillators[0].frequencies.includes(432));assert.equal(a.oscillators[0].starts.length,1);});
  await page.getByRole('button',{name:'528 Hz',exact:true}).click();
  await eventually(async()=>assert.ok((await snap()).contexts[0].oscillators[0].frequencies.includes(528)));
  await page.getByRole('button',{name:'Detener sonido',exact:true}).click();
  await eventually(async()=>assert.equal((await snap()).contexts[0].state,'closed'));
  await page.getByRole('button',{name:'Reproducir sonido',exact:true}).click();
  await eventually(async()=>assert.equal((await snap()).contexts[1].state,'running'));
  await page.getByRole('button',{name:'Comparar condiciones',exact:true}).click();
  await eventually(async()=>assert.equal((await snap()).contexts[1].state,'closed'));
  assert.equal(await page.getByRole('button',{name:'Reproducir sonido',exact:true}).count(),0);
  assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
});

test('Qualia alternate WAV plays without opening a Web Audio context and stops on leaving',{timeout:60000},async t=>{
  const context=await harness.browser.newContext({viewport:{width:390,height:844},reducedMotion:'reduce'});
  t.after(()=>context.close());await context.addInitScript(observeBrowser);
  const page=await context.newPage();page.setDefaultTimeout(8000);
  await page.goto(harness.origin+'/laboratorio-cimatico?area=qualia');
  await page.getByRole('button',{name:'Probar altavoz (WAV · 3 s)',exact:true}).click();
  await eventually(async()=>{const a=await page.getByTestId('qualia-native-audio').evaluate(el=>({active:!el.paused,ready:el.readyState,duration:el.duration,src:el.currentSrc}));assert.ok(a.active&&a.ready>=2&&Math.abs(a.duration-3)<.01&&a.src.startsWith('blob:'));});
  assert.equal((await page.evaluate(()=>window.__fhUI.snapshot())).contexts.length,0);
  await page.getByRole('button',{name:'Detener sonido',exact:true}).click();
  assert.equal(await page.getByTestId('qualia-native-audio').evaluate(el=>el.paused&&!el.hasAttribute('src')),true);
  await page.getByRole('button',{name:'Probar altavoz (WAV · 3 s)',exact:true}).click();
  await eventually(async()=>assert.equal(await page.getByTestId('qualia-native-audio').evaluate(el=>el.paused),false));
  await page.getByRole('button',{name:'Comparar condiciones',exact:true}).click();
  assert.equal(await page.getByTestId('qualia-native-audio').count(),0);
});

test('Atlas mobile: prior description, three candidate ratings, motion, no-match export without audio or another diary',{timeout:60000},async t=>{
  const context=await harness.browser.newContext({viewport:{width:390,height:844},reducedMotion:'reduce'});
  t.after(()=>context.close());await context.addInitScript(observeBrowser);
  const page=await context.newPage();page.setDefaultTimeout(8000);
  await page.goto(harness.origin+'/laboratorio-cimatico?area=qualia');
  await page.getByRole('button',{name:'Atlas personal',exact:true}).click();
  assert.equal(await page.getByRole('button',{name:'Fijar descripción y comparar',exact:true}).isEnabled(),false);
  assert.equal(await page.getByRole('img',{name:'Patrón de textura del Atlas'}).count(),0);
  await page.getByLabel('Textura de la experiencia',{exact:true}).fill('Prueba: suave y localizada');
  await page.getByRole('button',{name:'Fijar descripción y comparar',exact:true}).click();
  assert.equal(await page.getByRole('button',{name:'Comparar condiciones',exact:true}).isEnabled(),false);
  for(let i=0;i<3;i++){
    if(i===0){
      await page.getByRole('button',{name:'Animar textura',exact:true}).click();
      await page.getByRole('button',{name:'Pausar textura',exact:true}).click();
    }
    await page.getByRole('button',{name:'Registrar parecido',exact:true}).click();
  }
  await page.getByRole('heading',{name:'Ajusta el patrón que más se parece',exact:true}).waitFor();
  await page.getByRole('button',{name:'Ninguno encaja',exact:true}).click();
  await page.getByRole('heading',{name:'Ficha del atlas lista',exact:true}).waitFor();
  const download=page.waitForEvent('download');
  await page.getByRole('button',{name:'Exportar ficha del Atlas',exact:true}).click();
  assert.ok((await download).suggestedFilename().startsWith('atenea-qualia-atlas-'));
  assert.equal((await page.evaluate(()=>window.__fhUI.snapshot())).contexts.length,0);
  assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
  await page.getByRole('button',{name:'Comparar condiciones',exact:true}).click();
  await page.getByRole('heading',{name:'Comparación personal',exact:true}).waitFor();
});
