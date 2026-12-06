#!/usr/bin/env node
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join, relative, resolve } from 'node:path';
import { EJEMPLO, generarHtml, validar } from '../src/landing.js';

const AYUDA = `Uso: plantilla-landing <negocio.json> [--salida carpeta] [--forzar] [--json]
       plantilla-landing --ejemplo > negocio.json

  negocio.json   datos del negocio (empieza con --ejemplo)
  --salida       carpeta donde se escribe index.html (por defecto, ./landing)
  --forzar       sobrescribe un index.html que no creó esta herramienta
  --json         informe en JSON (errores, avisos, archivo)
  --ejemplo      imprime un negocio.json de ejemplo

Sale con código 1 si el JSON tiene errores y 2 si hay un error de uso.`;

function salir(mensaje, codigo = 2) {
  console.error(`Error: ${mensaje}`);
  process.exit(codigo);
}

const args = process.argv.slice(2);
if (args.includes('--help') || args.includes('-h')) {
  console.log(AYUDA);
  process.exit(0);
}
if (args.includes('--ejemplo')) {
  console.log(JSON.stringify(EJEMPLO, null, 2));
  process.exit(0);
}

let salida = 'landing';
const sueltos = [];
for (let i = 0; i < args.length; i++) {
  const a = args[i];
  if (a === '--salida') {
    salida = args[++i];
    if (!salida || salida.startsWith('-')) salir('--salida necesita una carpeta.');
  } else if (a === '--forzar' || a === '--json') continue;
  else if (a.startsWith('-')) salir(`opción desconocida: ${a}. Usa --help.`);
  else sueltos.push(a);
}
const comoJson = args.includes('--json');
if (sueltos.length !== 1) salir('indica un archivo negocio.json (o usa --ejemplo para crear uno).');

let negocio;
try {
  negocio = JSON.parse(readFileSync(sueltos[0], 'utf8'));
} catch (e) {
  if (e.code === 'ENOENT') salir(`no existe «${sueltos[0]}». Crea uno con: plantilla-landing --ejemplo > negocio.json`);
  salir(`«${sueltos[0]}» no es JSON válido (${e.message}).`);
}

const { errores, avisos, datos } = validar(negocio);
const destino = join(resolve(salida), 'index.html');
let escrito = null;
if (datos) {
  if (existsSync(destino) && !args.includes('--forzar')) {
    const previo = readFileSync(destino, 'utf8');
    if (!previo.includes('content="plantilla-landing"'))
      salir(`${relative('.', destino) || destino} ya existe y no lo creó esta herramienta. Usa otra --salida o --forzar.`);
  }
  mkdirSync(resolve(salida), { recursive: true });
  writeFileSync(destino, generarHtml(datos));
  escrito = relative('.', destino) || destino;
}

if (comoJson) {
  console.log(JSON.stringify({ errores, avisos, archivo: escrito }, null, 2));
} else {
  for (const e of errores) console.error(`✗ ${e}`);
  for (const a of avisos) console.log(`! ${a}`);
  if (escrito) console.log(`✓ ${escrito} (ábrelo en el navegador)`);
  else console.error(`\n${errores.length} error(es): no se ha generado nada.`);
}
process.exit(errores.length ? 1 : 0);
