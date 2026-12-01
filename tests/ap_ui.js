/* Lancer depuis le dossier tests :  npm install  puis  node lancer.js
   Le dépôt courrier doit être à côté (..\..\courrier) avec ses dépendances,
   ou indiqué par COURRIER_DIR. CHROMIUM_PATH est facultatif. */
const path=require('path'),os=require('os');
const ROOT=path.resolve(__dirname,'..');
const COURRIER=process.env.COURRIER_DIR||path.resolve(__dirname,'..','..','courrier');
const TMP=path.join(os.tmpdir(),'typo-cao-tests',path.basename(__filename,'.js'));require('fs').rmSync(TMP,{recursive:true,force:true});require('fs').mkdirSync(TMP,{recursive:true});  // chaque test repart de zéro
const NAV=process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{};
const {chromium}=require('playwright');const fs=require('fs'),http=require('http');
const CODES=[];const vf=global.fetch;
global.fetch=async(u,o)=>{if(String(u).includes('graph.facebook.com')){const b=JSON.parse(o.body);CODES.push(b.type==='template'?b.template.components[0].parameters[0].text:(b.text.body.match(/\d{6}/)||[])[0]);return new Response('{"messages":[{"id":"x"}]}',{status:200})}
 if(String(u).includes('api.github.com')){const p=new URL(u).searchParams;return new Response(JSON.stringify({content:Buffer.from(String(u).includes('avis.json')?'[]':fs.readFileSync(path.join(ROOT,'config.json'))).toString('base64'),sha:'x'}),{status:200})}
 return vf(u,o)};
Object.assign(process.env,{PORT:'8902',WHATSAPP_ACCESS_TOKEN:'t',WHATSAPP_PHONE_NUMBER_ID:'1',TYPO_CAO_WHATSAPP_TO:'+33665433314',TYPO_CAO_SESSION_SECRET:'s',TYPO_CAO_DATA_DIR:path.join(TMP,'srv3'),TYPO_CAO_GITHUB_TOKEN:'g'});
require(path.join(ROOT,'serveur','server.js'));

const mime=p=>p.endsWith('.html')?'text/html; charset=utf-8':p.endsWith('.js')?'application/javascript; charset=utf-8':p.endsWith('.css')?'text/css; charset=utf-8':p.endsWith('.json')?'application/json':p.endsWith('.webp')?'image/webp':'application/octet-stream';
const st=http.createServer((q,r)=>{let p=q.url.split('?')[0];if(p==='/')p='/admin.html';const f=path.join(ROOT,p);if(!fs.existsSync(f)){r.writeHead(404);return r.end()}r.writeHead(200,{'Content-Type':mime(p)});fs.createReadStream(f).pipe(r)});
const ok=(l,c)=>console.log((c?'OK  ':'KO  ')+l);
const UA={iphone:'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1',
 mac:'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Safari/605.1.15'};
async function ctxPour(b,ua,vp){const ctx=await b.newContext({locale:'fr-FR',userAgent:ua,viewport:vp});
 await ctx.route('**/cdnjs.cloudflare.com/**',r=>r.abort());
 await ctx.route('**/typo.atelierdedemain.fr/api/typo-cao/**',async route=>{const q=route.request();const u=new URL(q.url());
  if(q.method()==='OPTIONS')return route.fulfill({status:204,headers:{'access-control-allow-origin':'*','access-control-allow-headers':'*','access-control-allow-methods':'*'}});
  const r=await vf('http://127.0.0.1:8902'+u.pathname+u.search,{method:q.method(),headers:{'content-type':'application/json',...(q.headers().authorization?{authorization:q.headers().authorization}:{})},body:['GET','HEAD'].includes(q.method())?undefined:q.postData()});
  return route.fulfill({status:r.status,headers:{'content-type':'application/json','access-control-allow-origin':'*'},body:await r.text()});});
 return ctx;}
async function connecter(ctx){const p=await ctx.newPage();const errs=[];p.on('pageerror',e=>errs.push(e.message));p._errs=errs;
 await p.goto('http://localhost:8903/admin.html');await p.waitForTimeout(700);
 CODES.length=0;await p.fill('#numtel','06 65 43 33 14');await p.click('#loginBtn');await p.waitForTimeout(400);
 await p.fill('#otp',CODES[0]);await p.click('#loginBtn');await p.waitForTimeout(1500);
 await p.evaluate(()=>{const m=document.getElementById('nvModal');if(m)m.hidden=true});return p;}
(async()=>{await new Promise(r=>st.listen(8903,r));await new Promise(r=>setTimeout(r,500));
 const b=await chromium.launch({...NAV,args:['--no-sandbox']});
 const cI=await ctxPour(b,UA.iphone,{width:390,height:844});const pI=await connecter(cI);
 const cM=await ctxPour(b,UA.mac,{width:1300,height:900});const pM=await connecter(cM);
 ok('connectée sur les deux',await pI.locator('#dashView').isVisible()&&await pM.locator('#dashView').isVisible());
 ok('bouton « Mes appareils » dans l\'en-tête',await pM.locator('#appareilsBtn').isVisible());
 await pM.click('#appareilsBtn');await pM.waitForTimeout(800);
 const noms=await pM.locator('.ap-nom span:first-child').allTextContents();
 ok('liste : '+noms.join(' / '),noms.length===2&&noms.includes('Mac · Safari')&&noms.includes('iPhone · Safari'));
 ok('« Cet appareil » sur le Mac',/Mac/.test(await pM.locator('.ap-ligne.courant .ap-nom').textContent()));
 ok('icônes : téléphone pour l\'iPhone',(await pM.locator('.ap-ligne:not(.courant) .ap-ico rect').getAttribute('x'))==='7');
 ok('adresse pour ajouter un appareil : '+await pM.locator('#apUrl').textContent(),/admin\.html$/.test(await pM.locator('#apUrl').textContent()));
 // renommer
 await pM.locator('.ap-ligne:not(.courant) .ap-renommer').click();await pM.locator('.ap-champ').fill('iPhone de Yuan');await pM.keyboard.press('Enter');await pM.waitForTimeout(600);
 ok('renommé : iPhone de Yuan',(await pM.locator('.ap-nom span:first-child').allTextContents()).includes('iPhone de Yuan'));
 await pM.screenshot({path:path.join(TMP,'appareils.png')});
 // retirer : premier clic = demande de confirmation, second = retrait
 const bt=pM.locator('.ap-ligne:not(.courant) .ap-retirer');await bt.click();await pM.waitForTimeout(150);
 ok('premier clic : « Confirmer ? »',(await bt.textContent())==='Confirmer ?');
 await bt.click();await pM.waitForTimeout(800);
 ok('iPhone retiré de la liste',(await pM.locator('.ap-ligne').count())===1);
 // l'iPhone est coupé à sa prochaine action
 await pI.click('.onglets button[data-page="collections"]').catch(()=>{});await pI.reload();await pI.waitForTimeout(1500);
 ok('iPhone renvoyé à la porte',await pI.locator('#authFields').isVisible()&&!(await pI.locator('#dashView').isVisible()));
 ok('avec la raison : « '+(await pI.locator('#loginMsg').textContent())+' »',/retiré/.test(await pI.locator('#loginMsg').textContent()));
 await pI.screenshot({path:path.join(TMP,'iphone_retire.png')});
 // le Mac continue
 await pM.reload();await pM.waitForTimeout(1500);
 ok('le Mac reste connecté après rechargement',await pM.locator('#dashView').isVisible());
 // chinois
 await pM.click('#langues button[data-lang="zh"]');await pM.waitForTimeout(300);await pM.click('#appareilsBtn');await pM.waitForTimeout(700);
 ok('en chinois : '+await pM.locator('#apModal h2').textContent(),/受信任设备/.test(await pM.locator('#apModal h2').textContent()));
 // retirer l'appareil courant = déconnexion
 await pM.keyboard.press('Escape');await pM.waitForTimeout(200);
 ok('Échap ferme la fenêtre',await pM.locator('#apModal').isHidden());
 await pM.click('#langues button[data-lang="fr"]');await pM.waitForTimeout(300);
 await pM.click('#appareilsBtn');await pM.waitForTimeout(700);
 ok('liste retraduite en français : '+await pM.locator('.ap-ici').textContent(),(await pM.locator('.ap-ici').textContent())==='Cet appareil');
 const bc=pM.locator('.ap-ligne.courant .ap-retirer');await bc.click();await bc.click();await pM.waitForTimeout(1500);
 ok('retirer cet appareil-ci = se déconnecter',await pM.locator('#authFields').isVisible());
 ok('aucune erreur JS',pI._errs.length===0&&pM._errs.length===0);
 await b.close();st.close();process.exit(0)})().catch(e=>{console.error(e);process.exit(1)});
