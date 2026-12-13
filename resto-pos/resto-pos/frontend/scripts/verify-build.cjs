const { existsSync, readFileSync } = require('node:fs');
const path = require('node:path');
for (const entry of ['menu.html','kitchen.html','staff-dashboard.html','admin.html','platform.html']) {
  const file = path.join('dist',entry);
  if (!existsSync(file)) throw new Error(`Missing production entry: ${entry}`);
  for (const match of readFileSync(file,'utf8').matchAll(/(?:src|href)="(\/assets\/[^"?#]+)"/g)) {
    if (!existsSync(path.join('dist',match[1]))) throw new Error(`Missing built asset: ${match[1]}`);
  }
}
console.log('Verified all five production HTML entries and their local asset references.');
