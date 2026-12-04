/* Offline campaign export. No network requests or publication. */
const fs = require('node:fs/promises');
const path = require('node:path');
const {createHash} = require('node:crypto');
const out = __dirname;
const root = path.resolve(out, '../../..');
const fontConfig = `/tmp/pixelkovia-maintenance-fonts-${process.pid}.conf`;
process.env.FONTCONFIG_FILE = fontConfig;
const sharp = require(path.join(root, 'admin/node_modules/sharp'));
const esc = s => String(s).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&apos;'}[c]));
const uri = (b, mime) => `data:${mime};base64,${b.toString('base64')}`;
const hash = b => createHash('sha256').update(b).digest('hex');
const fontPaths = [
  ['Manrope', 'assets/social/facebook/sources/fonts/Manrope-ExtraBold.ttf', 800],
  ['DM Sans', 'assets/social/facebook/sources/fonts/DM-Sans-Medium.ttf', 500],
  ['Caveat', 'assets/fonts/Caveat.ttf', 400]
];
const mascotPaths = [
  'assets/social/concepts-2026-11-26-room-v2/sources/mascots/piko-peeking.png',
  'assets/social/concepts-2026-11-26-room-v2/sources/mascots/guardy-sitting.png',
  'assets/social/concepts-2026-11-26-room-v2/sources/mascots/pixi-seated.png'
];
const cream = '#fff7ea', mint = '#b4efd6', navy = '#0b1428';

async function textBounds(t) {
  const b = await sharp(Buffer.from(`<svg width="2600" height="300"><text x="80" y="190" font-family="${t.font}" font-weight="${t.weight}" font-size="${t.size}" fill="white">${esc(t.text)}</text></svg>`)).ensureAlpha().raw().toBuffer({resolveWithObject:true});
  let x0=b.info.width,y0=b.info.height,x1=-1,y1=-1;
  for(let y=0;y<b.info.height;y++)for(let x=0;x<b.info.width;x++)if(b.data[(y*b.info.width+x)*4+3]>20){x0=Math.min(x0,x);x1=Math.max(x1,x);y0=Math.min(y0,y);y1=Math.max(y1,y);}
  if(x1<0)throw Error('Missing text raster: '+t.text);
  return {text:t.text,x:t.x+x0-80,y:t.y+y0-190,width:x1-x0+1,height:y1-y0+1,size:t.size};
}

async function compose(item,index,format,fontCss,mascots) {
  const story=format==='story', W=1080,H=story?1920:1350;
  const name=`${item.date}_${item.slug}_${format}`;
  const source=`sources/${name}.png`, original=await fs.readFile(path.join(out,source));
  const meta=await sharp(original).metadata();
  // Each source was generated independently for this ratio; this only normalizes
  // the generator's few-pixel rounding to the exact requested export dimensions.
  const drift=Math.abs((meta.width/meta.height)/(W/H)-1);
  if(drift>0.012)throw Error(`Wrong native source ratio for ${name}: ${meta.width}x${meta.height}`);
  const photo=await sharp(original).resize(W,H,{fit:'fill'}).toColourspace('srgb').png().toBuffer();
  const top=story?348:107;
  const records=[];
  function text(text,x,y,size,options={}){
    const t={text,x,y,size,font:'Manrope',weight:800,fill:cream,...options};records.push(t);
    return `<text x="${x}" y="${y}" font-family="${t.font}" font-weight="${t.weight}" font-size="${t.size}" fill="${t.fill}">${esc(text)}</text>`;
  }
  const logo=`<g fill="${mint}">${[[0,0],[14,0],[0,14],[14,14]].map(([x,y])=>`<rect x="${76+x}" y="${top-24+y}" width="10" height="10" rx="2"/>`).join('')}</g>`+text('Pixelkovia',119,top,36);
  let headline='';
  for(let k=0;k<item.headline.length;k++){
    const one=item.headline.length===1;
    const y=story?(one?480:445+k*83):(one?219:195+k*82);
    let size=one?84:71;
    const font=k===1?'Caveat':'Manrope',weight=k===1?400:800;
    let t={text:item.headline[k],x:76,y,size,font,weight};
    let b=await textBounds(t);
    while(b.width>925&&size>48){size--;t.size=size;b=await textBounds(t);}
    headline+=text(t.text,76,y,size,{font,weight,fill:k===1?'#d3bdff':cream});
  }
  let mascot='';const selected=[];
  const addMascot=(idx,x,y,size)=>{
    selected.push({source:mascotPaths[idx],sha256:mascots[idx].hash,x,y,size});
    return `<image href="${mascots[idx].uri}" x="${x}" y="${y}" width="${size}" height="${size}"/>`;
  };
  if(index===9){
    mascot=addMascot(0,660,story?308:60,118)+addMascot(1,778,story?315:66,115)+addMascot(2,894,story?308:59,111);
  }else{
    mascot=addMascot(index%3,864,story?309:67,130);
  }
  const gradientBottom=story?590:335;
  const svg=`<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}"><title>Pixelkovia · ${item.date} · ${format}</title><desc>Generovaná ilustračná rodinná scéna. Pôvodné logo, fonty a maskoti Pixelkovia. Ilustračné rekvizity, bez riešení a QR.</desc><style>${fontCss}</style><defs><linearGradient id="readability" x1="0" y1="0" x2="0" y2="1"><stop stop-color="${navy}" stop-opacity=".48"/><stop offset=".7" stop-color="${navy}" stop-opacity=".2"/><stop offset="1" stop-color="${navy}" stop-opacity="0"/></linearGradient></defs><image href="${uri(photo,'image/png')}" width="${W}" height="${H}"/><rect width="${W}" height="${gradientBottom}" fill="url(#readability)"/>${logo}${headline}${mascot}</svg>`;
  // Keep shared sources once in the campaign folder instead of embedding the
  // same fonts/characters in all twenty authoring files. PNG export is unchanged.
  const externalFonts=fontPaths.map(([family,file,weight])=>`@font-face{font-family:'${family}';src:url('../sources/fonts/${path.basename(file)}') format('truetype');font-weight:${weight}}`).join('');
  let editableSvg=svg.replace(fontCss,externalFonts).replace(uri(photo,'image/png'),'../'+source);
  for(let m=0;m<mascots.length;m++)editableSvg=editableSvg.replaceAll(mascots[m].uri,'../sources/brand/'+path.basename(mascotPaths[m]));
  await fs.writeFile(path.join(out,'editable',name+'.svg'),editableSvg);
  const png=await sharp(Buffer.from(svg),{limitInputPixels:false}).flatten({background:navy}).toColourspace('srgb').withMetadata({exif:{IFD0:{ImageDescription:'Pixelkovia: AI-generated illustrative family scene; original brand artwork; illustrative props, not customer photograph or actual puzzle. Independently generated composition for this format.'}}}).png().toBuffer();
  await fs.writeFile(path.join(out,name+'.png'),png);
  await sharp(png).resize({width:360}).jpeg({quality:90}).toFile(path.join(out,'previews',name+'.jpg'));
  const bounds=[];
  for(const t of records){
    const b=await textBounds(t);bounds.push(b);
    if(b.x<70||b.x+b.width>1010||b.y<(story?288:65)||b.y+b.height>(story?1490:1100))throw Error('Text beyond safe area: '+name+' '+t.text);
  }
  return {date:item.date,format,file:name+'.png',editable:'editable/'+name+'.svg',dimensions:[W,H],bytes:png.length,sha256:hash(png),source:{file:source,sha256:hash(original),dimensions:[meta.width,meta.height],ratioNormalization:drift},textBounds:bounds,mascots:selected,storyLinkSticker:story?{x:270,y:1500,width:540,height:120}:null};
}

function dayLabel(date){return new Intl.DateTimeFormat('sk-SK',{day:'numeric',month:'numeric',year:'numeric',timeZone:'Europe/Bratislava'}).format(new Date(date+'T12:00:00Z'));}
async function board(items,format){
  const cols=5,cellW=format==='feed'?320:250,thumbW=cellW-24;
  const thumbH=Math.round(thumbW*(format==='feed'?1.25:1920/1080));
  const cellH=thumbH+64,W=cols*cellW,H=cellH*2+80,layers=[];
  const title=`<svg width="${W}" height="70"><text x="18" y="34" fill="${cream}" font-family="Manrope" font-weight="800" font-size="25">Pixelkovia · ${format==='feed'?'10 príspevkov · 4 : 5':'10 Stories · 9 : 16'}</text><text x="18" y="59" fill="${mint}" font-family="DM Sans" font-size="17">5. 12. 2026 – 10. 1. 2027 · návrhy na kontrolu</text></svg>`;
  layers.push({input:Buffer.from(title),top:0,left:0});
  for(let i=0;i<items.length;i++){
    const x=(i%cols)*cellW+12,y=Math.floor(i/cols)*cellH+80;
    const name=`${items[i].date}_${items[i].slug}_${format}.png`;
    layers.push({input:await sharp(path.join(out,name)).resize(thumbW,thumbH).toBuffer(),left:x,top:y});
    layers.push({input:Buffer.from(`<svg width="${thumbW}" height="50"><text x="0" y="26" fill="${cream}" font-family="Manrope" font-weight="800" font-size="18">${dayLabel(items[i].date)}</text><text x="0" y="46" fill="${mint}" font-family="DM Sans" font-size="14">${esc(items[i].slug.replaceAll('-',' '))}</text></svg>`),left:x,top:y+thumbH});
  }
  await sharp({create:{width:W,height:H,channels:3,background:navy}}).composite(layers).jpeg({quality:92}).toFile(path.join(out,format==='feed'?'PREHLAD-10-PRISPEVKOV.jpg':'PREHLAD-10-STORIES.jpg'));
}

async function documents(config){
  let md='# Pixelkovia · udržiavacia kampaň\n\n5. 12. 2026 – 10. 1. 2027 · 10 príspevkov + 10 Stories. **Pripravené na kontrolu; nič nebolo publikované ani naplánované.**\n\nVšetky časy sú v pásme **Europe/Bratislava (CET)**. Ide o návrh času pre rodinné publikum, nie údaj odvodený zo štatistík účtu. Feed: 1080 × 1350 PNG. Story: 1080 × 1920 PNG; každá má samostatne generovanú kompozíciu.\n\nText v poli Facebook alebo Instagram je hotový na skopírovanie. URL v instagramovom popise nie je klikateľná; ak je v profile nastavený správny odkaz, možno doplniť „Odkaz nájdete aj v BIO.“ Stories používajú skutočnú odkazovú nálepku vloženú až v editore platformy, s cieľom https://pixelkovia.rodulab.com/ a názvom „Pozrieť Pixelkoviu“. Odporúčané miesto nálepky: x = 270, y = 1500, 540 × 120 px. Krátke Story texty sú voliteľné a nie sú napevno v obrázku.\n\nScény sú AI generované ilustračné fotografie, nie zábery skutočných zákazníkov. Papiere a obrazovky sú ilustračné rekvizity, nie ukážky konkrétnych úloh ani presné herné rozhranie. Ukrytie medzi knihami či pri nábytku je inšpirácia, pri hraní sa riaďte rodičovským návodom. Použití maskoti sú pôvodné schválené súbory. Vianočné príspevky neponúkajú darčekový poukaz ani fyzické balenie hry.\n\n';
  let csv='Dátum;Čas;Časové pásmo;Feed;Story;Facebook;Instagram;Story text;Odkaz\n';
  const q=s=>'"'+String(s).replaceAll('"','""')+'"';
  for(const item of config.items){
    const base=`${item.date}_${item.slug}`,url=config.destination;
    const copy=item.copy+'\n\n'+url;
    md+=`## ${dayLabel(item.date)} · ${item.time}\n\n- Feed: [${base}_feed.png](${base}_feed.png)\n- Story: [${base}_story.png](${base}_story.png)\n- Slogan na obrázku: „${item.headline.join(' ')}“\n\n**Facebook**\n\n${copy}\n\n**Instagram**\n\n${copy}\n\n**Story (voliteľný krátky text)**\n\n${item.story}\n\nOdkazová nálepka: **Pozrieť Pixelkoviu** → ${url}\n\n`;
    csv+=[item.date,item.time,config.timezone,base+'_feed.png',base+'_story.png',copy,copy,item.story,url].map(q).join(';')+'\n';
  }
  md+='## Kontrolný prehľad\n\n![Všetkých 10 príspevkov](PREHLAD-10-PRISPEVKOV.jpg)\n\n![Všetkých 10 Stories](PREHLAD-10-STORIES.jpg)\n\n[Otvoriť párový prehľad feed + Story](OTVORIT-NAHLAD.html). CSV je pracovný prehľad na manuálne plánovanie; nejde o garantovaný importný formát Meta Business Suite.\n';
  await fs.writeFile(path.join(out,'SOCIAL_POSTS_2026-12_2027-01.md'),md);
  await fs.writeFile(path.join(out,'PUBLIKACNY-PLAN.csv'),'\ufeff'+csv);
  const cards=config.items.map(i=>{const b=`${i.date}_${i.slug}`;return `<article><h2>${dayLabel(i.date)} · ${i.time}</h2><div class="pair">${['feed','story'].map(f=>`<figure><a href="${b}_${f}.png"><img loading="lazy" src="previews/${b}_${f}.jpg" alt="${esc(i.headline.join(' '))} · ${f}"></a><figcaption><a href="${b}_${f}.png" download>${f==='feed'?'Feed 4:5':'Story 9:16'} · PNG</a> · <a href="editable/${b}_${f}.svg">SVG</a></figcaption></figure>`).join('')}</div><p>${esc(i.copy)}</p><p><a href="${config.destination}">${config.destination}</a></p><details><summary>Story text</summary><p>${esc(i.story)}</p></details></article>`;}).join('');
  await fs.writeFile(path.join(out,'OTVORIT-NAHLAD.html'),`<!doctype html><html lang="sk"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Pixelkovia · 10 príspevkov</title><style>body{margin:0;padding:24px;background:${navy};color:${cream};font:16px/1.5 system-ui}main{max-width:1600px;margin:auto}h1{font-size:30px}a{color:${mint}}header p{max-width:1000px}.grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(380px,1fr));gap:32px}article{padding:18px;background:#142138;border-radius:12px}h2{font-size:20px;margin-top:0}.pair{display:grid;grid-template-columns:1fr 1fr;gap:14px;align-items:start}figure{margin:0}img{width:100%;display:block;border-radius:5px}figcaption{font-size:13px;margin-top:8px}p{white-space:pre-line}summary{cursor:pointer}@media(max-width:440px){body{padding:12px}.grid{grid-template-columns:1fr}article{padding:12px}}</style><main><header><h1>Pixelkovia · udržiavacia kampaň</h1><p>10 príspevkov a 10 samostatne komponovaných Stories · 5. 12. 2026 – 10. 1. 2027. Návrhy časov v Europe/Bratislava. Nič nebolo publikované ani naplánované. AI generované ilustračné scény a rekvizity, nie fotografie zákazníkov alebo presné herné rozhranie.</p><p><a href="PREHLAD-10-PRISPEVKOV.jpg">Všetkých 10 feed obrázkov naraz</a> · <a href="PREHLAD-10-STORIES.jpg">Všetkých 10 Stories naraz</a> · <a href="SOCIAL_POSTS_2026-12_2027-01.md">Hotové texty</a> · <a href="PUBLIKACNY-PLAN.csv">CSV plán</a></p><p>PNG sú finálne súbory na ručné nahratie. Kliknutím na náhľad otvoríte originál. Do Story pridajte v editore klikateľnú nálepku „Pozrieť Pixelkoviu“ s cieľom <a href="${config.destination}">Pixelkovia</a>, odporúčane do priestoru x270/y1500/540×120. URL v instagramovom popise nie je klikateľná.</p></header><section class="grid">${cards}</section></main></html>`);
}

async function main(){
  await fs.writeFile(fontConfig,`<?xml version="1.0"?><!DOCTYPE fontconfig SYSTEM "urn:fontconfig:fonts.dtd"><fontconfig><dir>${root}/assets/social/facebook/sources/fonts</dir><dir>${root}/assets/fonts</dir><cachedir>/tmp/pixelkovia-maintenance-font-cache</cachedir></fontconfig>`);
  for(const dir of ['editable','previews','sources/brand','sources/fonts'])await fs.mkdir(path.join(out,dir),{recursive:true});
  for(const file of mascotPaths)await fs.copyFile(path.join(root,file),path.join(out,'sources/brand',path.basename(file)));
  for(const [,file]of fontPaths)await fs.copyFile(path.join(root,file),path.join(out,'sources/fonts',path.basename(file)));
  for(const file of ['assets/social/facebook/sources/fonts/OFL-Manrope.txt','assets/social/facebook/sources/fonts/OFL-DM-Sans.txt','assets/fonts/OFL-Caveat.txt'])await fs.writeFile(path.join(out,'sources/fonts',path.basename(file)),(await fs.readFile(path.join(root,file),'utf8')).replace(/[ \t]+$/gm,''));
  const config=JSON.parse(await fs.readFile(path.join(out,'campaign.json'),'utf8'));
  let fontCss='';const fonts=[];
  for(const [family,file,weight]of fontPaths){const b=await fs.readFile(path.join(root,file));fontCss+=`@font-face{font-family:'${family}';src:url(${uri(b,'font/ttf')}) format('truetype');font-weight:${weight}}`;fonts.push({family,file,sha256:hash(b)});}
  const mascots=await Promise.all(mascotPaths.map(async file=>{const b=await fs.readFile(path.join(root,file));return{uri:uri(b,'image/png'),hash:hash(b)};}));
  const exports=[];
  for(let i=0;i<config.items.length;i++)for(const f of ['feed','story']){
    const file=`${config.items[i].date}_${config.items[i].slug}_${f}`;
    try{await fs.access(path.join(out,'sources',file+'.png'));}catch{console.log('Awaiting generation: '+file);continue;}
    exports.push(await compose(config.items[i],i,f,fontCss,mascots));console.log('Exported: '+file);
  }
  await fs.writeFile(path.join(out,'artwork.json'),JSON.stringify({mode:'built-in image_gen + original brand assets and editable native typography',publication:false,scheduled:false,destination:config.destination,fonts,exports},null,2)+'\n');
  await documents(config);
  if(exports.length===20){await board(config.items,'feed');await board(config.items,'story');}
  await fs.rm(fontConfig,{force:true});
}
main().catch(e=>{console.error(e);process.exitCode=1});
