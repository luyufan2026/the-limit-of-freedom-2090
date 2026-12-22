import assert from 'node:assert/strict';
import {chromium} from '@playwright/test';
const browser=await chromium.launch({channel:'chrome',headless:true});
try{
  const page=await browser.newPage({viewport:{width:1100,height:700},deviceScaleFactor:.8});
  // Accelerate the long camera holds only. Media playback uses a real-time clock.
  await page.addInitScript(() => {
    const clock = performance.now.bind(performance);
    const frame = requestAnimationFrame.bind(window);
    let start = clock(), origin = start, rate = 5;
    performance.now = () => origin + (clock() - start) * rate;
    window.requestAnimationFrame = callback => frame(() => callback(performance.now()));
    window.setRate = value => {
      origin = performance.now();
      start = clock();
      rate = value;
    };
  });
  const errors=[];page.on('pageerror',e=>errors.push(e.message));
  await page.goto(process.env.DEMO_URL||'http://127.0.0.1:5201/',{waitUntil:'domcontentloaded'});
  const snapshot = () => page.evaluate(() => window.__experience.snapshot());
  await page.getByText('Visual Q · Preview').waitFor({timeout:90000});
  const city = (await snapshot()).cityUUID;
  await page.screenshot({path:'/private/tmp/visualq-opening.png'});
  await page.getByRole('button',{name:'English',exact:true}).click();
  await page.getByText('The Birth of Perception Technology').waitFor();
  await page.waitForFunction(()=>window.__experience.audio().lineIndex===0);
  assert.equal((await snapshot()).cityUUID,city);
  assert.equal(await page.evaluate(()=>window.__experience.audio().score.file),'harbor-instrumental.mp3');
  await page.getByRole('button',{name:'Skip prologue'}).click();
  await page.waitForFunction(()=>window.__experience.snapshot().leadModels.length===3);
  await page.waitForFunction(()=>window.__experience.snapshot().previewIndex===7);
  await page.getByRole('heading',{name:'Elias Morgan'}).waitFor();
  await page.getByRole('button',{name:'Activate perception interface'}).click();
  await page.waitForFunction(()=>window.__experience.audio().lineIndex===7);
  await page.getByRole('button',{name:'Restore the forest'}).click();
  assert.equal(await page.getByRole('slider').inputValue(),'100');
  await page.waitForFunction(()=>window.__experience.snapshot().weights.rainforest>.95);
  await page.screenshot({path:'/private/tmp/visualq-elias.png'});
  await page.getByRole('button',{name:'Continue →'}).click();
  await page.getByRole('heading',{name:'Adrian Lin'}).waitFor();
  await page.getByRole('button',{name:'Enable neural interface'}).click();
  await page.getByRole('button',{name:'Enable experimental configuration'}).click();
  await page.getByRole('button',{name:'Continue →'}).click();
  await page.getByRole('heading',{name:'Camille Laurent'}).waitFor();
  await page.getByRole('button',{name:'Activate perception interface'}).click();
  await page.getByRole('button',{name:'Load last Christmas'}).click();
  assert.equal(await page.getByRole('slider').inputValue(),'88');
  await page.waitForFunction(()=>window.__experience.snapshot().weights.french>.80);
  assert.equal((await snapshot()).cityUUID,city);
  await page.screenshot({path:'/private/tmp/visualq-camille.png'});
  await page.getByRole('button',{name:'Enter the city →'}).click();
  await page.waitForFunction(()=>window.__experience.snapshot().chapter==='opening');
  assert.equal((await snapshot()).cityUUID,city);
  assert.equal(await page.locator('main').getAttribute('data-narrative'),'cityExploration');
  assert.equal(await page.evaluate(()=>JSON.parse(localStorage.getItem('linger.narrative-v2.memory')).length),3);
  assert.deepEqual(errors,[]);
  if(process.env.FULL_CITY==='1'){

    await page.waitForFunction(()=>window.__experience.snapshot().chapter==='explore',null,{timeout:150000});
    const initial=await page.evaluate(()=>window.__experience.snapshot());
    assert(initial.fountainPosition,'A physical fountain must be placed');
    for(let index=0;index<3;index++){
      await page.locator('.perception-option').nth(index).click();
      await page.getByRole('button',{name:'Accept',exact:true}).click();
      const mode=['rainforest','cyberpunk','french'][index];
      await page.waitForFunction(id=>window.__experience.snapshot().visited.includes(id),mode,{timeout:90000});
    }
    await page.getByRole('button',{name:'Go to the fountain'}).click();
    await page.getByRole('heading',{name:'Camille',exact:true}).waitFor();
    await page.waitForFunction(()=>window.__experience.audio().lineIndex===10);
    const camera=await page.evaluate(()=>window.__experience.snapshot());
    assert.equal(camera.fountainView,true);
    // The speakers take turns without requiring a click after each line.
    await page.waitForFunction(()=>window.__experience.audio().lineIndex===13);
    await page.getByRole('button',{name:'What are you seeing?'}).click();
    await page.getByRole('button',{name:'Request sharing'}).click();
    await page.getByRole('button',{name:'Decline',exact:true}).click();
    await page.getByRole('button',{name:'Request sharing'}).click();
    await page.getByRole('button',{name:'Accept',exact:true}).click();
    await page.waitForFunction(()=>window.__experience.snapshot().sharedView?.mode==='french');
    await page.getByRole('button',{name:'Disconnect',exact:true}).click();
    await page.waitForFunction(()=>window.__experience.snapshot().sharedView?.mode==='rainforest');
    await page.getByRole('button',{name:'Continue to waterfront'}).click();
    await page.waitForFunction(()=>window.__experience.snapshot().narrativeReady);
    assert.equal((await page.evaluate(()=>window.__experience.snapshot())).cityUUID,initial.cityUUID);
    assert.deepEqual(errors,[]);
    console.log('Passed city career choices, fountain, denied/accepted sharing, disconnect, fixed city geometry, countdown gate.');
    if(process.env.FULL_ENDING==='1'){
      await page.waitForFunction(()=>window.__experience.snapshot().chapter==='climax',null,{timeout:180000});
      assert.equal(await page.locator('main').getAttribute('data-narrative'),'countdown');
      await page.waitForFunction(()=>window.__experience.audio().score.file==='countdown-photograph.mp3' && window.__experience.audio().score.playing,null,{timeout:90000});
      await page.waitForFunction(()=>window.__experience.snapshot().chapter==='fault',null,{timeout:150000});
      await page.locator('.v2-safety').waitFor();
      await page.getByRole('button',{name:'Restore physical reality'}).click();
      await page.waitForFunction(()=>window.__experience.snapshot().split==='faces',null,{timeout:90000});
      await page.waitForFunction(()=>window.__experience.audio().score.file==='finale-some-other-place.mp3' && window.__experience.audio().score.playing);
      await page.evaluate(()=>window.setRate(1));
      await page.waitForFunction(()=>window.__experience.snapshot().split==='harbor',null,{timeout:90000});
      // Both cuts use the published harbor dialogue, in the same three panes.
      for (const [speaker, phrase] of [
        ['french', "I really don't know how long"],
        ['cyberpunk', 'Is the world I see'],
        ['rainforest', 'The world we see in dreams'],
        ['french', "Maybe I've been living"],
      ]) {
        await page.locator('.reflection-caption[data-speaker="' + speaker + '"]').filter({hasText:phrase}).waitFor({timeout:45000});
      }
      await page.waitForFunction(()=>window.__experience.audio().reflectionCues===4,null,{timeout:90000});
      await page.evaluate(()=>window.setRate(5));
      await page.waitForFunction(()=>window.__experience.snapshot().chapter==='finale',null,{timeout:180000});
      assert.equal(await page.locator('main').getAttribute('data-narrative'),'postExperience');
      await page.getByRole('button',{name:'Archives',exact:true}).click();
      await page.getByRole('button',{name:'Agent Memory',exact:true}).click();
      await page.getByText('Browser-local memory.',{exact:false}).waitFor();
      await page.getByRole('button',{name:'×',exact:true}).click();
      await page.getByRole('button',{name:'Replay',exact:true}).click();
      await page.getByRole('button',{name:'English',exact:true}).waitFor();
      assert((await page.evaluate(()=>JSON.parse(localStorage.getItem('linger.narrative-v2.memory')).length))>3);
      assert.deepEqual(errors,[]);
      console.log('Passed V2 actual countdown, safety fallback, split views, closing title, archives and replay memory.');
    }
  }
  console.log('Passed actual browser: language, prologue skip, three device interactions, live city blend, persistent memory, city handover.');
}finally{await browser.close();}
