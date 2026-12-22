import {before,after,test} from 'node:test';
import assert from 'node:assert/strict';
import {startHarness,observeBrowser} from './browser-harness.mjs';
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
