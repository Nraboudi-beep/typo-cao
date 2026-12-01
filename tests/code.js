/* Lancer depuis le dossier tests :  npm install  puis  node lancer.js
   Le dépôt courrier doit être à côté (..\..\courrier) avec ses dépendances,
   ou indiqué par COURRIER_DIR. CHROMIUM_PATH est facultatif. */
const path=require('path'),os=require('os'),assert=require('assert');
const ROOT=path.resolve(__dirname,'..');
const COURRIER=process.env.COURRIER_DIR||path.resolve(__dirname,'..','..','courrier');
const TMP=path.join(os.tmpdir(),'typo-cao-tests',path.basename(__filename,'.js'));require('fs').rmSync(TMP,{recursive:true,force:true});require('fs').mkdirSync(TMP,{recursive:true});  // chaque test repart de zéro
const NAV=process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{};
/* Le serveur de l'atelier ne crée jamais deux codes à la fois. On intercepte
   les appels à l'API WhatsApp pour lire les codes « envoyés » et le corps exact
   de chaque requête Meta. ECHEC simule un refus de Meta : 'modele' (le modèle
   seul) ou 'tout' (modèle et texte). Aucun message réel ne part. */
const ENVOIS=[];const vraiFetch=global.fetch;let ECHEC=null;
global.fetch=async(url,o)=>{ if(String(url).includes('graph.facebook.com')){ const b=JSON.parse(o.body);
  const code=b.type==='template'?b.template.components[0].parameters[0].text:(b.text.body.match(/\d{6}/)||[])[0];
  ENVOIS.push({canal:b.type,code,url:String(url),corps:b});
  if(ECHEC==='tout'||(ECHEC==='modele'&&b.type==='template'))  // Meta peut recopier un paramètre dans son message d'erreur
    return new Response(JSON.stringify({error:{message:'(#132001) Template name does not exist in the translation',type:'OAuthException',code:132001,error_data:{details:'param '+code},fbtrace_id:'Atest'}}),{status:400});
  return new Response(JSON.stringify({messages:[{id:'x'}]}),{status:200}); }
  return vraiFetch(url,o); };
// les journaux du serveur sont gardés pour vérifier qu'aucun code n'y apparaît
const JOURNAUX=[];console.error=(...a)=>JOURNAUX.push(a.join(' '));
Object.assign(process.env,{PORT:'8899',WHATSAPP_ACCESS_TOKEN:'t',WHATSAPP_PHONE_NUMBER_ID:'1184673048066914',TYPO_CAO_WHATSAPP_TO:'+33600000001,+33600000002',
  TYPO_CAO_SESSION_SECRET:'s',TYPO_CAO_DATA_DIR:path.join(TMP,'srv'),TYPO_CAO_GITHUB_TOKEN:'g'});
require(path.join(ROOT,'serveur','server.js'));
const ok=(l,c)=>console.log((c?'OK  ':'KO  ')+l);
const egal=(a,b)=>{try{assert.deepStrictEqual(a,b);return true}catch{return false}};
// 5 demandes de code par adresse et par quart d'heure : chaque partie du test a la sienne
const post=(p,b,ip='10.0.0.1')=>vraiFetch('http://127.0.0.1:8899/api/typo-cao'+p,{method:'POST',headers:{'Content-Type':'application/json','X-Forwarded-For':ip},body:JSON.stringify(b)}).then(async r=>({code:r.status,corps:await r.json().catch(()=>({}))}));
const pause=()=>new Promise(r=>setTimeout(r,200));
(async()=>{await new Promise(r=>setTimeout(r,500));

 // --- 1er clic : le modèle d'authentification, et lui seul
 await post('/login',{numero:'06 00 00 00 01'});await pause();
 const c1=ENVOIS[0]&&ENVOIS[0].code;
 ok('1er clic : un seul envoi, le modèle '+JSON.stringify(ENVOIS.map(e=>e.canal)),ENVOIS.length===1&&ENVOIS[0].canal==='template'&&/^\d{6}$/.test(c1));
 const m=ENVOIS[0].corps;
 ok('envoyé depuis le numéro configuré',ENVOIS[0].url.endsWith('/1184673048066914/messages'));
 ok('destinataire au format Meta (sans « + »)',m.messaging_product==='whatsapp'&&m.to==='33600000001');
 ok('modèle typo_cao_code, langue fr',m.template.name==='typo_cao_code'&&egal(m.template.language,{code:'fr'}));
 ok('le code dans le corps ET dans le bouton « Copier le code »',egal(m.template.components,[
   {type:'body',parameters:[{type:'text',text:c1}]},
   {type:'button',sub_type:'url',index:'0',parameters:[{type:'text',text:c1}]}]));

 await post('/login',{numero:'06 00 00 00 01'});await pause();
 ok('2e clic sur « Recevoir le code » : le MÊME code, par le modèle',ENVOIS.length===2&&ENVOIS[1].canal==='template'&&ENVOIS[1].code===c1);
 await post('/login',{numero:'06 00 00 00 01',relance:true});await pause();
 ok('retour de WhatsApp : même code, en message texte seulement',ENVOIS.length===3&&ENVOIS[2].canal==='text'&&ENVOIS[2].code===c1);
 const r=await post('/verify',{numero:'06 00 00 00 01',code:c1});
 ok('le premier code reste valable pour se connecter',r.code===200&&!!r.corps.jeton);
 const tok=JSON.parse(Buffer.from(r.corps.jeton.split('.')[0],'base64url'));
 ok('session de 30 jours, avec le numéro',Math.round((tok.exp-Date.now())/864e5)===30&&tok.tel==='+33600000001');
 await post('/login',{numero:'06 00 00 00 01'});await pause();
 ok('après connexion, une nouvelle demande crée un nouveau code',ENVOIS.length===4&&ENVOIS[3].code!==c1);
 await post('/login',{numero:'06 99 99 99 99',relance:true});await pause();
 ok('numéro non autorisé : aucun envoi',ENVOIS.length===4);

 // --- Meta refuse le modèle : repli sur le texte, erreur journalisée sans le code
 ECHEC='modele';const n=ENVOIS.length;
 const r2=await post('/login',{numero:'06 00 00 00 02'},'10.0.0.2');await pause();
 const c2=ENVOIS[n]&&ENVOIS[n].code;
 ok('modèle refusé : le même code repart aussitôt en texte '+JSON.stringify(ENVOIS.slice(n).map(e=>e.canal)),
   r2.code===200&&ENVOIS.length===n+2&&ENVOIS[n].canal==='template'&&ENVOIS[n+1].canal==='text'&&ENVOIS[n+1].code===c2);
 ok('l\'erreur Meta est journalisée',JOURNAUX.some(l=>l.includes('132001')&&l.includes('typo_cao_code')));
 ok('… sans jamais le code',JOURNAUX.length>0&&!JOURNAUX.some(l=>l.includes(c2)));
 const j=await vraiFetch('http://127.0.0.1:8899/api/typo-cao/journal',{headers:{Authorization:'Bearer '+r.corps.jeton}}).then(x=>x.json());
 ok('le journal de l\'atelier note l\'envoi en texte',j.connexions.some(c=>c.type==='code_envoye_texte'));

 // --- Meta refuse tout : l'atelier l'annonce, toujours sans le code dans les journaux
 ECHEC='tout';const avant=JOURNAUX.length;
 const r3=await post('/login',{numero:'06 00 00 00 02'},'10.0.0.2');
 ok('modèle et texte refusés : erreur 502 annoncée',r3.code===502&&r3.corps.error&&r3.corps.error.code==='WHATSAPP_SEND_FAILED');
 ok('… et toujours aucun code dans les journaux',JOURNAUX.length>avant&&!JOURNAUX.some(l=>l.includes(c2)));
 process.exit(0)})();
