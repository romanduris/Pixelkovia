// Read-only diagnostics. Never sends events, changes Meta settings, deploys or
// treats an available endpoint / "Connected" label as proof of delivery.
import {pathToFileURL} from 'node:url';
import {createHash} from 'node:crypto';
import {META_GATEWAY_ORIGINS,META_PIXEL_CSP} from '../funnel/meta-gateway-policy.mjs';

const pixelId='1120983200688486',site='https://pixelkovia.rodulab.com';
export function parseGatewayConfiguration(script){
  // Parse data only. Do not execute a remote configuration as JavaScript.
  const match=script.match(/config\.set\("1120983200688486",\s*"openbridge",\s*(\{[\s\S]*?\})\);/);
  if(!match)throw Error('OpenBridge configuration for the expected Pixel was not found.');
  const config=JSON.parse(match[1]);
  if(!Array.isArray(config.endpoints)||!config.endpoints.length)throw Error('No OpenBridge endpoints.');
  const origin=value=>{
    const url=new URL(value);
    if(url.protocol!=='https:'||url.username||url.password||url.port||!['','/'].includes(url.pathname)||url.search||url.hash)throw Error('Unexpected gateway URL shape.');
    return url.origin;
  };
  return config.endpoints.map(endpoint=>({primary:origin(endpoint.endpoint),fallback:endpoint.fallbackDomain?origin(endpoint.fallbackDomain):null,alwaysRetry:endpoint.alwaysRetry===true,enrichmentDisabled:endpoint.enrichmentDisabled===true}));
}
export function connectSources(policy){
  return policy.split(';').map(s=>s.trim().split(/\s+/)).find(parts=>parts[0]==='connect-src')?.slice(1)||[];
}
export async function diagnoseMetaGateway({fetchImpl=fetch,token=process.env.META_ADS_ACCESS_TOKEN,capture=false}={}){
  async function get(url,authenticated=false){
    const response=await fetchImpl(url,{method:'GET',redirect:'error',signal:AbortSignal.timeout(20000),headers:authenticated?{Authorization:'Bearer '+token.trim()}: {}});
    return response;
  }
  const scriptResponse=await get('https://connect.facebook.net/signals/config/'+pixelId);
  if(!scriptResponse.ok)throw Error('Meta public configuration HTTP '+scriptResponse.status);
  const configScript=await scriptResponse.text(),endpoints=parseGatewayConfiguration(configScript);
  const configured=[...new Set(endpoints.flatMap(e=>[e.primary,e.fallback].filter(Boolean)))].sort();
  const frame=await get(site+'/assets/meta-pixel'),liveSources=connectSources(frame.headers.get('content-security-policy')||'');
  const result={recordedAt:new Date().toISOString(),readOnly:true,pixelId,endpoints,
    publicConfiguration:{sha256:createHash('sha256').update(configScript).digest('hex'),openBridgePluginLoaded:configScript.includes('fbq.loadPlugin("openbridge3")'),pixelOptedIn:configScript.includes('instance.optIn("'+pixelId+'", "OpenBridge", true)')},
    configuredOriginsMatchAllowlist:JSON.stringify(configured)===JSON.stringify([...META_GATEWAY_ORIGINS].sort()),
    production:{httpStatus:frame.status,connectSources:liveSources,gatewayOriginsAllowed:META_GATEWAY_ORIGINS.filter(origin=>liveSources.includes(origin))},
    proposedConnectSources:connectSources(META_PIXEL_CSP),
    ownership:{metaPixelBusiness:null,cloudAccountOwner:'Not verified by cloud credentials; owner confirmed Meta-managed gateway on 2026-12-01.'},
    endToEnd:{verified:false,reason:'No correlated gateway receipt / Meta Test Events evidence. This command sends no events.'}};
  async function graph(path,params={}){
    const url=new URL('https://graph.facebook.com/v26.0/'+path);
    for(const [key,value] of Object.entries(params))url.searchParams.set(key,String(value));
    const response=await get(url,true),data=await response.json();
    // Do not expose tokens, arbitrary provider response bodies or event data.
    return {httpStatus:response.status,...data.error?{error:{code:data.error.code,subcode:data.error.error_subcode,type:data.error.type}}:{data}};
  }
  if(token?.trim()){
    const owner=await graph(pixelId,{fields:'id,name,owner_business'});
    result.ownership.metaPixelBusiness=owner.data?.owner_business??null;
    result.metaOwnerRead={httpStatus:owner.httpStatus,...owner.error?{error:owner.error}:{}};
    const business=owner.data?.owner_business?.id;
    if(/^\d{8,20}$/.test(business||'')){
      const gateway=await graph(business+'/openbridge_configurations',{fields:'id'});
      result.metaGatewayRegistry={httpStatus:gateway.httpStatus,...gateway.error?{error:gateway.error}:{visibleConfigurations:gateway.data?.data?.length??null},note:'An empty list does not disprove the public Pixel configuration or grant gateway log access.'};
    }
    const now=Math.floor(Date.now()/1000),stats=await graph(pixelId+'/stats',{aggregation:'event',start_time:now-86400,end_time:now});
    result.metaEventStats={httpStatus:stats.httpStatus,...stats.error?{error:stats.error}:{readable:true},note:'Readable aggregate statistics alone do not prove receipt of a correlated test event.'};
  }else result.metaOwnerRead={available:false,reason:'META_ADS_ACCESS_TOKEN is not available.'};
  if(capture){
    const {mkdtemp,writeFile}=await import('node:fs/promises'),{tmpdir}=await import('node:os'),path=await import('node:path');
    const sdk=await get('https://connect.facebook.net/en_US/fbevents.js');
    if(!sdk.ok)throw Error('Meta SDK HTTP '+sdk.status);
    const directory=await mkdtemp(path.join(tmpdir(),'pixelkovia-meta-fixtures-'));
    const sdkPath=path.join(directory,'fbevents.js'),configPath=path.join(directory,'pixel-config.js');
    await writeFile(sdkPath,await sdk.text(),{mode:0o600});await writeFile(configPath,configScript,{mode:0o600});
    result.fixtures={sdkPath,configPath,note:'Public SDK/config captured for intercepted local integration tests. No events sent.'};
  }
  return result;
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
  try{console.log(JSON.stringify(await diagnoseMetaGateway({capture:process.argv.includes('--capture')}),null,2));}
  catch{console.error('Meta gateway diagnostics failed. No settings or events were changed; check configuration access and HTTPS connectivity.');process.exitCode=1;}
}
