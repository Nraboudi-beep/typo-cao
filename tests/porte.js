/* Lancer depuis le dossier tests :  npm install  puis  node lancer.js
   Le dépôt courrier doit être à côté (..\..\courrier) avec ses dépendances,
   ou indiqué par COURRIER_DIR. CHROMIUM_PATH est facultatif. */
const path=require('path'),os=require('os');
const ROOT=path.resolve(__dirname,'..');
const COURRIER=process.env.COURRIER_DIR||path.resolve(__dirname,'..','..','courrier');
const TMP=path.join(os.tmpdir(),'typo-cao-tests',path.basename(__filename,'.js'));require('fs').rmSync(TMP,{recursive:true,force:true});require('fs').mkdirSync(TMP,{recursive:true});  // chaque test repart de zéro
const NAV=process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{};
const {chromium}=require('playwright');const fs=require('fs'),http=require('http');

const mime=p=>p.endsWith('.html')?'text/html; charset=utf-8':p.endsWith('.js')?'application/javascript; charset=utf-8':p.endsWith('.css')?'text/css; charset=utf-8':p.endsWith('.json')?'application/json':'application/octet-stream';
const srv=http.createServer((q,r)=>{let p=q.url.split('?')[0];if(p==='/')p='/admin.html';const f=path.join(ROOT,p);if(!fs.existsSync(f)){r.writeHead(404);return r.end()}r.writeHead(200,{'Content-Type':mime(p)});fs.createReadStream(f).pipe(r)});
const ok=(l,c)=>console.log((c?'OK  ':'KO  ')+l);const APPELS=[];
(async()=>{await new Promise(r=>srv.listen(8890,r));
 const b=await chromium.launch({...NAV,args:['--no-sandbox']});
 const ctx=await b.newContext({locale:'fr-FR',viewport:{width:1200,height:950}});const page=await ctx.newPage();
 const errs=[];page.on('pageerror',e=>errs.push(e.message));
 await page.route('**/cdnjs.cloudflare.com/**',r=>r.abort());
 await ctx.route('https://wa.me/**',r=>r.fulfill({status:200,contentType:'text/html',body:'<p>WhatsApp</p>'}));
 await page.route('**/typo.atelierdedemain.fr/api/typo-cao/**',async route=>{const u=new URL(route.request().url());const e=u.pathname.split('/').pop();
  if(e==='login')APPELS.push(JSON.parse(route.request().postData()||'{}'));
  const rep=(s,bo)=>route.fulfill({status:s,contentType:'application/json',body:JSON.stringify(bo)});
  if(e==='status')return rep(200,{configure:true,courrier:false});if(e==='visite')return rep(202,{});if(e==='login')return rep(200,{codeEnvoye:true});return rep(404,{});});
 await page.goto('http://localhost:8890/admin.html');await page.waitForTimeout(600);
 await page.fill('#numtel','06 65 43 33 14');await page.click('#loginBtn');await page.waitForTimeout(500);
 ok('aide WhatsApp visible tout de suite (plus d\'attente de 30 s)',await page.locator('#codeAide').isVisible());
 const href=await page.locator('#waCode').getAttribute('href');
 ok('le bouton ouvre WhatsApp avec « code » déjà écrit : '+href,href==='https://wa.me/33758882933?text=code');
 await page.screenshot({path:path.join(TMP,'porte.png')});
 const [wa]=await Promise.all([ctx.waitForEvent('page'),page.click('#waCode')]);
 await page.waitForTimeout(3000);await wa.close();await page.bringToFront();
 await page.evaluate(()=>{window.dispatchEvent(new Event('focus'));document.dispatchEvent(new Event('visibilitychange'))});
 await page.waitForTimeout(600);
 ok('au retour : relance automatique, une seule fois '+JSON.stringify(APPELS),APPELS.length===2&&APPELS[1].relance===true);
 ok('message de confirmation affiché',/reparti/.test(await page.locator('body').textContent()));
 await page.click('#renvoyerCode');await page.waitForTimeout(400);
 ok('le lien manuel renvoie aussi le même code (relance)',APPELS.length===3&&APPELS[2].relance===true);
 ok('aucune erreur JS',errs.length===0);
 await b.close();srv.close();process.exit(0)})().catch(e=>{console.error(e);process.exit(1)});
