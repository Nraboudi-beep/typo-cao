/* Lancer depuis le dossier tests :  npm install  puis  node lancer.js
   Le dépôt courrier doit être à côté (..\..\courrier) avec ses dépendances,
   ou indiqué par COURRIER_DIR. CHROMIUM_PATH est facultatif. */
const path=require('path'),os=require('os');
const ROOT=path.resolve(__dirname,'..');
const COURRIER=process.env.COURRIER_DIR||path.resolve(__dirname,'..','..','courrier');
const TMP=path.join(os.tmpdir(),'typo-cao-tests',path.basename(__filename,'.js'));require('fs').rmSync(TMP,{recursive:true,force:true});require('fs').mkdirSync(TMP,{recursive:true});  // chaque test repart de zéro
const NAV=process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{};
// le vrai service de courrier tourne pendant ce test : ses dépendances doivent être installées
try { require.resolve('mailparser', { paths: [path.join(COURRIER, 'serveur')] }); }
catch { console.log('KO  dépendances du courrier absentes : lancer  npm ci --omit=dev  dans ' + path.join(COURRIER, 'serveur')); process.exit(1); }
/* Onglet Courrier : filtres colorés, erreurs explicites. Vrai service courrier
   derrière (IMAP/SMTP simulés), serveur de l'atelier simulé. */
const {chromium}=require('playwright');
const fs=require('fs'),http=require('http'),crypto=require('crypto'),Module=require('module');
const DATA=path.join(TMP,'data');
fs.rmSync(DATA,{recursive:true,force:true});fs.mkdirSync(DATA,{recursive:true});
fs.writeFileSync(path.join(DATA,'comptes.json'),JSON.stringify([{adresse:'yuan.cao@atelierdedemain.fr',nom:'Yuan Cao',motdepasse:'m',langue:'fr',whatsapp:'33665433314'}]));
const PONT='pont';
Object.assign(process.env,{COURRIER_DATA:DATA,COURRIER_PORT:'8896',COURRIER_SECRET:'s',COURRIER_PONT:PONT,COURRIER_RELEVE_MINUTES:'999',COURRIER_ORIGINES:'http://localhost:8897'});
const brut=(de,nom,objet,texte,id)=>Buffer.from(`Message-ID: <${id}@ex.fr>\r\nFrom: ${nom} <${de}>\r\nTo: yuan.cao@atelierdedemain.fr\r\nSubject: =?UTF-8?B?${Buffer.from(objet).toString('base64')}?=\r\nDate: ${new Date().toUTCString()}\r\nMIME-Version: 1.0\r\nContent-Type: text/plain; charset=utf-8\r\n\r\n${texte}\r\n`);
const BOITE=[
 {uid:1,source:brut('claire@ex.fr','Claire Dubois','Demande de devis','Combien ?',1),vu:false},
 {uid:2,source:brut('li@ex.cn','李伟','报价','价格？',2),vu:false},
 {uid:3,source:brut('marc@ex.fr','Marc Petit','Merci','Bien reçu.',3),vu:true},
 {uid:4,source:brut('sophie@ex.fr','Sophie','Question','Une question.',4),vu:true}];
const faux={imapflow:{ImapFlow:class{async connect(){}async getMailboxLock(){return{release(){}}}
  fetch(){return(async function*(){for(const m of BOITE)yield{uid:m.uid,source:m.source,flags:new Set(m.vu?['\\Seen']:[])}})()}
  async logout(){}async close(){}}},
 nodemailer:{createTransport:()=>({async verify(){return true},async sendMail(){return{messageId:'<x>'}},close(){}})}};
const vrai=Module._load;Module._load=function(r,...a){return faux[r]||vrai.call(this,r,...a)};
require(path.join(COURRIER,'serveur','server.js'));
const mime=p=>p.endsWith('.html')?'text/html; charset=utf-8':p.endsWith('.js')?'application/javascript; charset=utf-8':p.endsWith('.css')?'text/css; charset=utf-8':p.endsWith('.json')?'application/json':'application/octet-stream';
const cfg=JSON.parse(fs.readFileSync(ROOT+'/config.json','utf8'));
const srv=http.createServer((q,r)=>{let p=q.url.split('?')[0];if(p==='/')p='/admin.html';const f=path.join(ROOT,p);if(!fs.existsSync(f)){r.writeHead(404);return r.end()}r.writeHead(200,{'Content-Type':mime(p)});fs.createReadStream(f).pipe(r)});
const ok=(l,c)=>console.log((c?'OK  ':'KO  ')+l);
let PASS_MODE='ok'; // ok | ancienne | autreNumero
async function ouvrir(b){
 const page=await b.newPage({locale:'fr-FR',viewport:{width:1300,height:950}});
 const errs=[];page.on('pageerror',e=>errs.push(e.message));
 await page.route('**/cdnjs.cloudflare.com/**',r=>r.abort());
 await page.route('**/typo.atelierdedemain.fr/api/typo-cao/**',async route=>{
  const u=new URL(route.request().url()),rep=(s,bo)=>route.fulfill({status:s,contentType:'application/json',body:JSON.stringify(bo)});
  const e=u.pathname.split('/').pop();
  if(e==='status')return rep(200,{configure:true,courrier:true,courrierUrl:'http://127.0.0.1:8896'});
  if(e==='visite')return rep(202,{ok:true});
  if(e==='login')return rep(200,{codeEnvoye:true});
  if(e==='verify')return rep(200,{jeton:'a.b',expireLe:new Date(Date.now()+864e5).toISOString()});
  if(e==='courrier-pass'){
   if(PASS_MODE==='ancienne')return rep(401,{error:{code:'TYPO_CAO_RECONNEXION',message:'Reconnecte-toi une fois pour ouvrir ton courrier'}});
   const tel=PASS_MODE==='autreNumero'?'+33612340099':'+33665433314';
   const c=Buffer.from(JSON.stringify({tel,exp:Date.now()+120000})).toString('base64url');
   return rep(200,{pass:c+'.'+crypto.createHmac('sha256',PONT).update(c).digest('base64url'),url:'http://127.0.0.1:8896'});}
  if(e==='journal')return rep(200,{jours:[],connexions:[],persistant:true});
  if(e==='tous'&&u.pathname.includes('revues'))return rep(200,{revues:[],liens:[]});
  if(e==='tous')return rep(200,{videos:[]});
  if(e==='qr')return rep(200,{types:[]});
  if(e==='file')return rep(200,{path:u.searchParams.get('path'),contentB64:Buffer.from(u.searchParams.get('path')==='avis.json'?'[]':JSON.stringify(cfg)).toString('base64')});
  return rep(404,{});});
 await page.goto('http://localhost:8897/admin.html');await page.waitForTimeout(700);
 await page.fill('#numtel','06 65 43 33 14');await page.click('#loginBtn');await page.waitForTimeout(300);
 await page.fill('#otp','123456');await page.click('#loginBtn');await page.waitForTimeout(1200);
 await page.evaluate(()=>{const m=document.getElementById('nvModal');if(m)m.classList.remove('on')});
 await page.click('.onglets button[data-page="courrier"]');await page.waitForTimeout(1500);
 return {page,errs};
}
(async()=>{
 await new Promise(r=>srv.listen(8897,r));await new Promise(r=>setTimeout(r,800));
 const b=await chromium.launch({...NAV,args:['--no-sandbox']});
 // 1) cas normal : filtres
 let {page,errs}=await ouvrir(b);
 const f=await page.locator('.co-f').allTextContents();
 ok('4 filtres avec leurs nombres : '+f.join(' | '),f.length===4&&/Tous4/.test(f[0])&&/Non lus2/.test(f[1])&&/Lus2/.test(f[2])&&/Répondus0/.test(f[3]));
 ok('« Tous » actif au départ',(await page.locator('.co-f.on').textContent()).startsWith('Tous'));
 ok('2 lignes non lues en relief, 2 lues au calme',(await page.locator('.co-msg.neuf').count())===2&&(await page.locator('.co-msg.lu').count())===2);
 const coul=await page.evaluate(()=>{const g=s=>getComputedStyle(document.querySelector(s)).boxShadow;return {neuf:g('.co-msg.neuf'),lu:g('.co-msg.lu')}});
 ok('filet doré sur les non lus, pas sur les lus',/inset/.test(coul.neuf)&&!/inset/.test(coul.lu));
 await page.click('.co-f[data-f="nonlus"]');await page.waitForTimeout(250);
 ok('filtre Non lus : 2 messages',(await page.locator('.co-msg').count())===2);
 await page.locator('.co-msg').first().click();await page.waitForTimeout(700);
 ok('ouvrir un message le fait passer en lu : compteur Non lus → '+(await page.locator('.co-f[data-f="nonlus"] b').textContent()),(await page.locator('.co-f[data-f="nonlus"] b').textContent())==='1');
 await page.locator('.co-mod').first().click();await page.waitForTimeout(200);
 await page.fill('#coBrouillon','Bonjour,\n\nC\'est noté.\n\nYuan');await page.waitForTimeout(200);
 await page.click('#coEnvoyer');await page.waitForTimeout(700);
 ok('après envoi : Répondus = 1',(await page.locator('.co-f[data-f="repondus"] b').textContent())==='1');
 await page.click('.co-f[data-f="repondus"]');await page.waitForTimeout(250);
 ok('filtre Répondus : la ligne porte « ✓ Répondu »',(await page.locator('.co-msg').count())===1&&/Répondu/.test(await page.locator('.co-etat').first().textContent()));
 await page.click('.co-f[data-f="lus"]');await page.waitForTimeout(250);
 ok('filtre Lus : les 2 lus d\'origine (le répondu n\'y est plus)',(await page.locator('.co-msg').count())===2);
 await page.click('#langues button[data-lang="zh"]');await page.waitForTimeout(700);
 ok('filtres traduits : '+(await page.locator('.co-f').allTextContents()).join(' | '),/未读/.test((await page.locator('.co-f').allTextContents()).join()));
 await page.click('#langues button[data-lang="fr"]');await page.waitForTimeout(500);
 await page.click('.co-f[data-f="tous"]');await page.waitForTimeout(300);
 await page.screenshot({path:path.join(TMP,'filtres.png')});
 await page.setViewportSize({width:412,height:915});await page.waitForTimeout(400);
 ok('mobile : les filtres tiennent sur une ligne',await page.evaluate(()=>document.getElementById('coFiltres').getBoundingClientRect().height<56));
 await page.screenshot({path:path.join(TMP,'filtres_mobile.png')});
 ok('aucune erreur JS',errs.length===0);await page.close();
 // 2) session ouverte avant la mise à jour
 PASS_MODE='ancienne';({page,errs}=await ouvrir(b));
 const t2=await page.locator('#pageCourrier').textContent();
 ok('ancienne session : titre « Courrier » (plus « Collections »)',/^\s*Courrier/.test(t2)&&!/Collections/.test(t2));
 ok('ancienne session : explique quoi faire + bouton',/Reconnecte-toi une fois/.test(t2)&&await page.locator('#pageCourrier button').isVisible());
 await page.close();
 // 3) connecté avec un numéro sans boîte
 PASS_MODE='autreNumero';({page,errs}=await ouvrir(b));
 const t3=await page.locator('#pageCourrier').textContent();
 ok('numéro sans boîte : dit lequel → '+t3.trim().slice(8,90),/finit par 0099/.test(t3));
 await page.close();
 await b.close();srv.close();process.exit(0);
})().catch(e=>{console.error(e);process.exit(1)});
