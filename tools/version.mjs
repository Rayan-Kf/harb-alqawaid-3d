// يكتب version.json: بصمة لكل ملفات اللعبة. شغّله قبل كل رفع: node tools/version.mjs
import { createHash } from 'node:crypto';
import { readFileSync, readdirSync, writeFileSync } from 'node:fs';
const files = ['index.html', 'css/style.css', 'css/home.css', 'css/phone.css', 'css/en.css', 'css/guide.css', 'css/team.css', 'css/cup.css', 'lang/en.js', 'lang/en2.js', ...readdirSync('js').sort().map((f) => `js/${f}`)];
const h = createHash('sha256');
for (const f of files) h.update(readFileSync(f));
writeFileSync('version.json', JSON.stringify({ v: h.digest('hex').slice(0, 12), files }) + '\n');
