// Copia os arquivos do site para www/, que é o que vai dentro do app Android.
import { cpSync, mkdirSync, rmSync } from 'node:fs';
const out = new URL('../www/', import.meta.url);
rmSync(out, { recursive: true, force: true });
mkdirSync(out, { recursive: true });
for (const f of ['index.html', 'manifest.webmanifest', 'css', 'js', 'icons']) {
  cpSync(new URL('../' + f, import.meta.url), new URL(f, out), { recursive: true });
}
console.log('www/ pronto');
