import {test} from 'node:test';
import assert from 'node:assert/strict';
import gateway from '../funnel/gateway.mjs';
import {META_GATEWAY_ORIGINS,META_PIXEL_CSP} from '../funnel/meta-gateway-policy.mjs';
import {connectSources,parseGatewayConfiguration,diagnoseMetaGateway} from '../scripts/diagnose-meta-gateway.mjs';

globalThis.PUBLIC_FILES=['/index.html','/checkout.html','/assets/meta-pixel.html','/meta-pixel.js'];
globalThis.PRIVATE_FILES={'/paid.pdf':{file:'paid.pdf',role:'game'}};
const site='https://pixelkovia.rodulab.com';
const env={ASSETS:{fetch:async()=>new Response('<!doctype html>',{headers:{'Content-Type':'text/html'}})},BACKEND:{fetch:async()=>new Response(null,{status:401})}};
const request=path=>gateway.fetch(new Request(site+path),env);
const directives=policy=>Object.fromEntries(policy.split(';').map(s=>s.trim().split(/\s+/)).filter(p=>p[0]).map(([name,...values])=>[name,values]));
const config=endpoints=>'config.set("1120983200688486", "openbridge", '+JSON.stringify({endpoints})+');';
const endpoints=[{endpoint:META_GATEWAY_ORIGINS[0]+'/',fallbackDomain:META_GATEWAY_ORIGINS[1],alwaysRetry:true,enrichmentDisabled:true}];

test('only the Pixel document gains the two exact gateway connect origins',async()=>{
 const frame=await request('/assets/meta-pixel');
 assert.equal(frame.status,200);assert.equal(frame.headers.get('Content-Security-Policy'),META_PIXEL_CSP);
 assert.deepEqual(connectSources(META_PIXEL_CSP),["'self'",'https://connect.facebook.net','https://www.facebook.com',...META_GATEWAY_ORIGINS]);
 const d=directives(META_PIXEL_CSP);
 assert.deepEqual(d['default-src'],["'none'"]);assert.deepEqual(d['script-src'],["'self'",'https://connect.facebook.net']);
 assert.deepEqual(d['img-src'],['https://www.facebook.com']);assert.deepEqual(d['frame-ancestors'],["'self'"]);
 for(const name of ['base-uri','form-action','object-src'])assert.deepEqual(d[name],["'none'"]);
 assert.equal(frame.headers.get('X-Robots-Tag'),'noindex, nofollow');
 for(const path of ['/','/checkout','/meta-pixel.js','/api/privacy/consent']){
  const response=await request(path),policy=response.headers.get('Content-Security-Policy');
  for(const origin of META_GATEWAY_ORIGINS)assert.ok(!policy.includes(origin),path+' must keep its isolated policy');
  assert.ok(!connectSources(policy).includes('https://www.facebook.com'));
 }
});
test('CSP repair preserves the public allowlist and protected routes',async()=>{
 for(const path of ['/_protected/paid.pdf','/game-data.js','/retired-page','/meta-gateway-policy.mjs'])assert.equal((await request(path)).status,404,path);
 assert.equal((await request('/paid.pdf')).status,404);
});
test('public Meta configuration is parsed as data and unexpected URL shapes fail closed',()=>{
 assert.deepEqual(parseGatewayConfiguration(config(endpoints)),[{primary:META_GATEWAY_ORIGINS[0],fallback:META_GATEWAY_ORIGINS[1],alwaysRetry:true,enrichmentDisabled:true}]);
 for(const endpoint of ['http://gateway.invalid/','https://user:password@gateway.invalid/','https://gateway.invalid:8443/','https://gateway.invalid/events','https://gateway.invalid/?token=private'])assert.throws(()=>parseGatewayConfiguration(config([{endpoint}])));
 assert.throws(()=>parseGatewayConfiguration('config.set("9999999999999999", "openbridge", {});'));
 assert.throws(()=>parseGatewayConfiguration(config([])));
 assert.throws(()=>parseGatewayConfiguration('config.set("1120983200688486", "openbridge", {endpoints:process.exit()});'));
});
test('diagnostics use GET only, do not send events or tokens to gateway hosts, and distinguish drift / blocked production / missing receipts',async()=>{
 const requests=[],token='SECRET_MUST_NOT_APPEAR_IN_REPORT';
 const fake=async(url,options)=>{
  const u=new URL(url);requests.push({url:u,options});assert.equal(options.method,'GET');assert.equal(options.redirect,'error');assert.equal(options.body,undefined);
  if(u.hostname==='graph.facebook.com'){
   assert.equal(options.headers.Authorization,'Bearer '+token);
   if(u.pathname.endsWith('/stats'))return Response.json({error:{code:100,type:'OAuthException',message:token}},{status:400});
   if(u.pathname.endsWith('/openbridge_configurations'))return Response.json({data:[]});
   return Response.json({owner_business:{id:'1152036633915736',name:'Pixelkovia | Rodinná dobrodružná hra'}});
  }
  assert.equal(options.headers.Authorization,undefined);
  if(u.hostname==='connect.facebook.net')return new Response(config(endpoints));
  assert.equal(u.href,site+'/assets/meta-pixel');
  return new Response('',{headers:{'Content-Security-Policy':"default-src 'none'; connect-src 'self' https://www.facebook.com"}});
 };
 const report=await diagnoseMetaGateway({fetchImpl:fake,token});
 assert.equal(report.configuredOriginsMatchAllowlist,true);assert.deepEqual(report.production.gatewayOriginsAllowed,[]);
 assert.equal(report.endToEnd.verified,false);assert.equal(report.metaEventStats.error.code,100);
 assert.equal(report.metaGatewayRegistry.visibleConfigurations,0);assert.equal(report.ownership.metaPixelBusiness.id,'1152036633915736');
 assert.ok(!JSON.stringify(report).includes(token));assert.ok(requests.every(r=>!META_GATEWAY_ORIGINS.includes(r.url.origin)));
 const drift=await diagnoseMetaGateway({token:'',fetchImpl:async url=>new URL(url).hostname==='connect.facebook.net'?new Response(config([{endpoint:'https://different-gateway.invalid/'}])):new Response('',{headers:{'Content-Security-Policy':META_PIXEL_CSP}})});
 assert.equal(drift.configuredOriginsMatchAllowlist,false);assert.equal(drift.endToEnd.verified,false);
 assert.deepEqual(drift.production.gatewayOriginsAllowed,META_GATEWAY_ORIGINS);
});
