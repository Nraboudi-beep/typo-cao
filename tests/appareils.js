/* Lancer depuis le dossier tests :  npm install  puis  node lancer.js
   Le dépôt courrier doit être à côté (..\..\courrier) avec ses dépendances,
   ou indiqué par COURRIER_DIR. CHROMIUM_PATH est facultatif. */
const path=require('path'),os=require('os');
const ROOT=path.resolve(__dirname,'..');
const COURRIER=process.env.COURRIER_DIR||path.resolve(__dirname,'..','..','courrier');
const TMP=path.join(os.tmpdir(),'typo-cao-tests',path.basename(__filename,'.js'));require('fs').rmSync(TMP,{recursive:true,force:true});require('fs').mkdirSync(TMP,{recursive:true});  // chaque test repart de zéro
const NAV=process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{};
const ENV=[];const vf=global.fetch;
global.fetch=async(u,o)=>{if(String(u).includes('graph.facebook.com')){const b=JSON.parse(o.body);ENV.push(b.type==='template'?b.template.components[0].parameters[0].text:(b.text.body.match(/\d{6}/)||[])[0]);return new Response('{"messages":[{"id":"x"}]}',{status:200})}return vf(u,o)};
Object.assign(process.env,{PORT:'8901',WHATSAPP_ACCESS_TOKEN:'t',WHATSAPP_PHONE_NUMBER_ID:'1',TYPO_CAO_WHATSAPP_TO:'+33600000001,+33600000002',TYPO_CAO_SESSION_SECRET:'s',TYPO_CAO_DATA_DIR:path.join(TMP,'srv2'),TYPO_CAO_GITHUB_TOKEN:'g',TYPO_CAO_COURRIER_PONT:'p',TYPO_CAO_COURRIER_URL:'http://x'});
require(path.join(ROOT,'serveur','server.js'));
const ok=(l,c)=>console.log((c?'OK  ':'KO  ')+l);
const api=(m,p,b,j)=>vf('http://127.0.0.1:8901/api/typo-cao'+p,{method:m,headers:{'Content-Type':'application/json',...(j?{Authorization:'Bearer '+j}:{})},body:b?JSON.stringify(b):undefined}).then(async r=>({code:r.status,c:await r.json().catch(()=>({}))}));
async function connecter(num,nom){ENV.length=0;await api('POST','/login',{numero:num});await new Promise(r=>setTimeout(r,150));const r=await api('POST','/verify',{numero:num,code:ENV[0],appareil:nom});return r.c.jeton;}
(async()=>{await new Promise(r=>setTimeout(r,500));
 const iphone=await connecter('0600000001','iPhone · Safari');
 const mac=await connecter('0600000001','Mac · Safari');
 const autre=await connecter('0600000002','PC Windows · Chrome');
 let r=await api('GET','/appareils',null,mac);
 ok('Yuan voit ses 2 appareils, pas celui de l\'autre personne : '+r.c.appareils.map(a=>a.nom+(a.courant?' (celui-ci)':'')).join(', '),r.c.appareils.length===2&&r.c.appareils.find(a=>a.courant).nom==='Mac · Safari');
 const idIphone=r.c.appareils.find(a=>a.nom.startsWith('iPhone')).id;
 r=await api('PUT','/appareils/'+idIphone,{nom:'iPhone de Yuan <script>'},mac);
 ok('renommer : '+r.c.nom,r.c.nom==='iPhone de Yuan script');
 r=await api('GET','/appareils',null,autre);
 const idAutre=r.c.appareils[0].id;
 r=await api('DELETE','/appareils/'+idAutre,null,mac);
 ok('impossible de retirer l\'appareil de quelqu\'un d\'autre ('+r.code+')',r.code===404);
 r=await api('DELETE','/appareils/'+idIphone,null,mac);
 ok('retirer l\'iPhone depuis le Mac',r.c.retire===true&&r.c.courant===false);
 r=await api('GET','/courrier-pass',null,iphone);
 ok('l\'iPhone retiré est déconnecté tout de suite ('+r.code+' '+(r.c.error&&r.c.error.code)+')',r.code===401&&r.c.error.code==='TYPO_CAO_APPAREIL_RETIRE');
 r=await api('GET','/courrier-pass',null,mac);
 ok('le Mac, lui, fonctionne toujours',r.code===200&&!!r.c.pass);
 const ipad=await connecter('0600000001','iPad · Safari');
 r=await api('DELETE','/appareils/autres',null,ipad);
 ok('« déconnecter tous les autres » depuis l\'iPad : '+r.c.retires+' retiré(s)',r.c.retires===1);
 r=await api('GET','/appareils',null,ipad);
 ok('il ne reste que l\'iPad',r.c.appareils.length===1&&r.c.appareils[0].courant);
 r=await api('GET','/appareils',null,autre);
 ok('l\'appareil de l\'autre personne n\'a pas été touché',r.code===200&&r.c.appareils.length===1);
 const tok=JSON.parse(Buffer.from(ipad.split('.')[0],'base64url'));
 const ancien=Buffer.from(JSON.stringify({u:'atelier',tel:'+33600000001',exp:Date.now()+1e9})).toString('base64url');
 const sig=require('crypto').createHmac('sha256','s').update(ancien).digest('base64url');
 r=await api('GET','/appareils',null,ancien+'.'+sig);
 ok('une ancienne session sans appareil est refusée ('+r.code+')',r.code===401);
 const fs=require('fs');const disque=JSON.parse(fs.readFileSync(path.join(TMP,'srv2','appareils.json'),'utf8'));
 ok('sur disque : ni code ni adresse IP, juste nom et dates',disque.every(a=>Object.keys(a).sort().join()==='creeLe,expireLe,id,nom,tel,vuLe'));
 process.exit(0)})();
