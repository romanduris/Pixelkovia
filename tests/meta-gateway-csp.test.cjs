// Actual built gateway + isolated Worker/D1. All external traffic is intercepted;
// receiver responses are fixtures, never evidence of real Meta/CAPI delivery.
const assert=require('node:assert/strict'),fs=require('node:fs');
const {chromium,devices}=require(process.env.PLAYWRIGHT_MODULE||'playwright');
(async()=>{
 const {workerServer}=await import('./helpers/worker-server.mjs');
 const {META_GATEWAY_ORIGINS:origins}=await import('../funnel/meta-gateway-policy.mjs');
 const realSdk=process.env.META_SDK_PATH,realConfig=process.env.META_CONFIG_PATH;
 assert.equal(!!realSdk,!!realConfig,'supply both public SDK and configuration fixtures, or neither');
 const stub=`(()=>{
   const q=window.fbq;window.__gatewayCompleted=[];
   q.callMethod=function(kind,name,params,options){
     if(kind!=='track')return;
     const body=JSON.stringify({event_name:name,event_id:options?.eventID||'qa-pageview',event_source_url:location.href,custom_data:params});
     const send=origin=>fetch(origin+'/events?cee=no',{method:'POST',headers:{'Content-Type':'application/json'},body}).then(r=>{if(!r.ok)throw Error('fixture failover');});
     void send(${JSON.stringify(origins[0])}).catch(()=>send(${JSON.stringify(origins[1])})).then(()=>window.__gatewayCompleted.push(name));
   };
   for(const args of q.queue)q.callMethod.apply(q,args);q.queue=[];
 })();`;
 const server=await workerServer(),browser=await chromium.launch({headless:true});
 const calls=[],sdkRequests=[];let legacyPolicy=true;
 const until=async(fn,message)=>{const end=Date.now()+15000;while(Date.now()<end){if(await fn())return;await new Promise(r=>setTimeout(r,50));}throw Error(message);};
 try{
  const context=await browser.newContext({...devices['Pixel 7'],ignoreHTTPSErrors:true});
  await context.addInitScript(()=>{
   window.__cspViolations=[];
   document.addEventListener('securitypolicyviolation',e=>window.__cspViolations.push({origin:(()=>{try{return new URL(e.blockedURI).origin;}catch{return e.blockedURI;}})(),directive:e.effectiveDirective,disposition:e.disposition}));
  });
  await context.route('**/*',async route=>{
   const req=route.request(),url=new URL(req.url());
   if(url.origin===server.url){
    if(legacyPolicy&&url.pathname==='/assets/meta-pixel'){
     // Reproduce the previous enforced header without changing any source or
     // generated file. A fixture response must still be blocked by the browser.
     const response=await route.fetch(),headers=response.headers();
     for(const origin of origins)headers['content-security-policy']=headers['content-security-policy'].replace(' '+origin,'');
     return route.fulfill({response,headers});
    }
    return route.continue();
   }
   if(url.hostname==='connect.facebook.net'){
    sdkRequests.push(url.pathname);
    return route.fulfill({contentType:'text/javascript',body:url.pathname.endsWith('/fbevents.js')?(realSdk?fs.readFileSync(realSdk,'utf8'):stub):realConfig&&url.pathname.startsWith('/signals/config/')?fs.readFileSync(realConfig,'utf8'):''});
   }
   if(url.hostname==='www.facebook.com')return route.fulfill({status:200,body:''});
   if(origins.includes(url.origin)){
    calls.push({origin:url.origin,path:url.pathname,body:req.postData()||'',url:req.url()});
    return route.fulfill({status:url.origin===origins[0]?503:200,contentType:'application/json',headers:{'Access-Control-Allow-Origin':'*'},body:JSON.stringify(url.origin===origins[0]?{error:'isolated primary failure'}:{events_received:1})});
   }
   return route.abort();
  });
  const page=await context.newPage();
  await page.goto(server.url+'/');await page.locator('.privacy-panel').waitFor({state:'visible'});
  assert.equal(sdkRequests.length,0);assert.equal(calls.length,0,'no gateway before consent');
  await page.locator('[data-privacy="reject"]').click();await page.locator('.privacy-panel').waitFor({state:'hidden'});
  assert.equal(calls.length,0);assert.equal(sdkRequests.length,0);
  await page.locator('.privacy-settings-link').click();await page.locator('[name="privacy-analytics"]').check();await page.locator('[data-privacy="save"]').click();
  await page.waitForFunction(()=>window.PixelkoviaConsent.allows('analytics'));assert.equal(sdkRequests.length,0);assert.equal(calls.length,0,'analytics alone cannot start CAPI');
  await page.locator('.privacy-settings-link').click();await page.locator('[name="privacy-analytics"]').uncheck();await page.locator('[name="privacy-marketing"]').check();await page.locator('[data-privacy="save"]').click();
  const frame=()=>page.frames().find(f=>f.url().endsWith('/assets/meta-pixel'));
  await until(()=>frame(),'clean Pixel frame');
  await until(async()=>{const vs=await frame().evaluate(()=>window.__cspViolations);return origins.every(origin=>vs.some(v=>v.origin===origin&&v.directive==='connect-src'&&v.disposition==='enforce'));},'previous CSP blocks primary and fallback');
  assert.equal(calls.length,0,'legacy CSP blocks requests before mocked receivers');
  legacyPolicy=false;await page.reload();
  await until(()=>calls.some(c=>c.origin===origins[1]),'fixed CSP allows primary and fallback after remembered marketing grant');
  let violations=await frame().evaluate(()=>window.__cspViolations);
  assert.ok(!violations.some(v=>v.directive==='connect-src'&&origins.includes(v.origin)),'gateway requests must not violate connect-src');
  assert.ok(calls.some(c=>c.origin===origins[0]));assert.ok(calls.every(c=>c.path==='/events'));
  if(!realSdk){
   await frame().waitForFunction(()=>window.__gatewayCompleted.includes('PageView'));
   const first=calls.slice(0,2).map(c=>JSON.parse(c.body));assert.equal(first[0].event_id,first[1].event_id,'fallback preserves the event identity');
  }
  // CSP must block unrelated providers and lookalike origins before the router.
  const denied=['https://arbitrary.cloud.run','https://unrelated.ecs.us-east-2.on.aws',origins[0]+'.attacker.invalid',origins[0]+':8443'];
  for(const origin of denied)assert.equal(await frame().evaluate(async origin=>{try{await fetch(origin+'/events');return false;}catch{return true;}},origin),true);
  await until(async()=>{const vs=await frame().evaluate(()=>window.__cspViolations);return denied.every(origin=>vs.some(v=>v.origin===origin&&v.disposition==='enforce'));},'unknown gateway origins blocked by enforced CSP');
  const countBefore=calls.length;
  for(const origin of origins)assert.equal(await page.evaluate(async origin=>{try{await fetch(origin+'/events');return false;}catch{return true;}},origin),true,'parent cannot connect to gateway');
  assert.equal(calls.length,countBefore);
  const previous=calls.length;
  await page.goto(server.url+'/checkout?client_secret=DO_NOT_SEND_SECRET&email=DO_NOT_SEND_EMAIL');
  await until(()=>calls.length>previous&&calls.slice(previous).some(c=>c.origin===origins[1]),'checkout uses the same allowed iframe gateway');
  assert.ok(calls.every(c=>!JSON.stringify(c).includes('DO_NOT_SEND')),'checkout URL values stay out of gateway requests');
  assert.ok((await frame().evaluate(()=>location.href)).endsWith('/assets/meta-pixel'));
  await page.locator('.privacy-settings-link').click();await page.locator('[data-privacy="reject"]').click();await page.locator('.privacy-panel').waitFor({state:'hidden'});
  assert.equal(await page.locator('iframe[src="/assets/meta-pixel"]').count(),0);
  const afterWithdrawal=calls.length;await page.reload();await page.waitForFunction(()=>window.PixelkoviaConsent&&!window.PixelkoviaConsent.pending);
  assert.equal(calls.length,afterWithdrawal,'no gateway after withdrawal and reload');
  const summary={mode:realSdk?'real-meta-sdk-with-intercepted-gateway':'fixture-sdk-with-intercepted-gateway',enforcedCsp:true,previousCspBlockedBoth:true,primaryAndFallbackReached:true,liveEventsSent:0,liveReceiverVerified:false,consentCases:['before-choice','rejected','analytics-only','marketing-only','withdrawn'],checkoutSecretsExcluded:true,unrelatedOriginsBlocked:true};
  console.log('PASS: '+JSON.stringify(summary));await context.close();
 }finally{await browser.close();await server.mf.dispose();}
})().catch(e=>{console.error(e);process.exitCode=1;});
