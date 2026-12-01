/* Lancer depuis le dossier tests :  npm install  puis  node lancer.js
   Le dépôt courrier doit être à côté (..\..\courrier) avec ses dépendances,
   ou indiqué par COURRIER_DIR. CHROMIUM_PATH est facultatif. */
const path=require('path'),os=require('os');
const ROOT=path.resolve(__dirname,'..');
const COURRIER=process.env.COURRIER_DIR||path.resolve(__dirname,'..','..','courrier');
const TMP=path.join(os.tmpdir(),'typo-cao-tests',path.basename(__filename,'.js'));require('fs').rmSync(TMP,{recursive:true,force:true});require('fs').mkdirSync(TMP,{recursive:true});  // chaque test repart de zéro
const NAV=process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{};
/* Le serveur de l'atelier ne crée jamais deux codes à la fois. On intercepte
   les appels à l'API WhatsApp pour lire les codes « envoyés ». */
const ENVOIS=[];const vraiFetch=global.fetch;
global.fetch=async(url,o)=>{ if(String(url).includes('graph.facebook.com')){ const b=JSON.parse(o.body);
  const code=b.type==='template'?b.template.components[0].parameters[0].text:(b.text.body.match(/\d{6}/)||[])[0];
  ENVOIS.push({canal:b.type,code}); return new Response(JSON.stringify({messages:[{id:'x'}]}),{status:200}); }
  return vraiFetch(url,o); };
Object.assign(process.env,{PORT:'8899',WHATSAPP_ACCESS_TOKEN:'t',WHATSAPP_PHONE_NUMBER_ID:'1',TYPO_CAO_WHATSAPP_TO:'+33600000001',
  TYPO_CAO_SESSION_SECRET:'s',TYPO_CAO_DATA_DIR:path.join(TMP,'srv'),TYPO_CAO_GITHUB_TOKEN:'g'});
require(path.join(ROOT,'serveur','server.js'));
const ok=(l,c)=>console.log((c?'OK  ':'KO  ')+l);
const post=(p,b)=>vraiFetch('http://127.0.0.1:8899/api/typo-cao'+p,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(b)}).then(async r=>({code:r.status,corps:await r.json().catch(()=>({}))}));
(async()=>{await new Promise(r=>setTimeout(r,500));
 await post('/login',{numero:'06 00 00 00 01'});await new Promise(r=>setTimeout(r,200));
 const c1=ENVOIS.map(e=>e.code);
 ok('1re demande : un code, par les deux canaux '+JSON.stringify(ENVOIS.map(e=>e.canal)),new Set(c1).size===1&&ENVOIS.length===2);
 await post('/login',{numero:'06 00 00 00 01'});await new Promise(r=>setTimeout(r,200));
 ok('2e appui sur « Recevoir le code » : le MÊME code',new Set(ENVOIS.map(e=>e.code)).size===1);
 const n=ENVOIS.length;
 await post('/login',{numero:'06 00 00 00 01',relance:true});await new Promise(r=>setTimeout(r,200));
 ok('retour de WhatsApp : même code, en message texte seulement',ENVOIS.length===n+1&&ENVOIS[n].canal==='text'&&ENVOIS[n].code===c1[0]);
 const r=await post('/verify',{numero:'06 00 00 00 01',code:c1[0]});
 ok('le premier code reste valable pour se connecter',r.code===200&&!!r.corps.jeton);
 const tok=JSON.parse(Buffer.from(r.corps.jeton.split('.')[0],'base64url'));
 ok('session de 30 jours, avec le numéro',Math.round((tok.exp-Date.now())/864e5)===30&&tok.tel==='+33600000001');
 await post('/login',{numero:'06 00 00 00 01'});await new Promise(r=>setTimeout(r,200));
 ok('après connexion, une nouvelle demande crée un nouveau code',ENVOIS[ENVOIS.length-1].code!==c1[0]);
 await post('/login',{numero:'06 99 99 99 99',relance:true});
 ok('numéro non autorisé : aucun envoi',ENVOIS.every(e=>true)&&ENVOIS.length===n+3);
 process.exit(0)})();
