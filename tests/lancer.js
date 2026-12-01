/* Lance chaque test l'un après l'autre et fait le compte.
   Première fois :  npm install  puis  npx playwright install chromium */
const { spawnSync } = require("child_process");
const fs = require("fs"), path = require("path");
const fichiers = process.argv.slice(2).length ? process.argv.slice(2)
  : fs.readdirSync(__dirname).filter(f => f.endsWith(".js") && f !== "lancer.js").sort();
let ok = 0, ko = 0;
for (const f of fichiers) {
  console.log("\n=== " + f);
  const r = spawnSync(process.execPath, [path.join(__dirname, f)], { encoding: "utf8", timeout: 300000 });
  const lignes = (r.stdout + r.stderr).split(/\r?\n/).filter(l => /^(OK|KO) /.test(l) || /Error/.test(l));
  for (const l of lignes) console.log("  " + l);
  ok += lignes.filter(l => l.startsWith("OK")).length;
  ko += lignes.filter(l => l.startsWith("KO") || /Error/.test(l)).length;
  if (r.status !== 0 && !lignes.some(l => /^KO|Error/.test(l))) { console.log("  KO  arrêt anormal (code " + r.status + ")"); ko++; }
}
console.log(`\n${ok} vérifications réussies, ${ko} en échec`);
process.exit(ko ? 1 : 0);
