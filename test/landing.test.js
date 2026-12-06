import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { EJEMPLO, contraste, enlaceWhatsapp, escapar, generarHtml, jsonLd, telefonoLimpio, urlSegura, validar } from '../src/landing.js';

const BIN = fileURLToPath(new URL('../bin/plantilla-landing.js', import.meta.url));
const ejecutar = (cwd, ...a) => spawnSync(process.execPath, [BIN, ...a], { cwd, encoding: 'utf8' });

test('caso normal: el ejemplo valida y genera una página completa', () => {
  const { errores, datos } = validar(EJEMPLO);
  assert.deepEqual(errores, []);
  const html = generarHtml(datos);
  assert.match(html, /<html lang="es">/);
  assert.match(html, /<title>Panadería Ejemplo · Panadería artesana<\/title>/);
  assert.match(html, /href="https:\/\/wa\.me\/34000000000"/);
  assert.match(html, /href="tel:\+34000000000"/);
  assert.match(html, /<dt>Sábado<\/dt><dd>8:00–14:00<\/dd>/);
  assert.match(html, /"@type": "LocalBusiness"/);
  assert.equal((html.match(/<h1>/g) || []).length, 1);
  assert.match(html, /<h1>Pan de masa madre recién hecho cada mañana.<\/h1>/); // el lema es el titular
});

test('teléfonos y WhatsApp', () => {
  assert.equal(telefonoLimpio('+34 986 12 34 56'), '+34986123456');
  assert.equal(telefonoLimpio('0034 986123456'), '+34986123456');
  assert.equal(telefonoLimpio('986 123 456'), '986123456');
  assert.equal(telefonoLimpio('12345'), null); // demasiado corto
  assert.equal(telefonoLimpio('llámanos'), null);
  assert.deepEqual(enlaceWhatsapp('+34 600 11 22 33'), { url: 'https://wa.me/34600112233' });
  assert.ok(enlaceWhatsapp('600112233').aviso); // sin prefijo: wa.me no lo abre
});

test('límite: solo nombre → página mínima y avisos de lo que falta', () => {
  const { errores, avisos, datos } = validar({ nombre: 'Taller Mínimo' });
  assert.deepEqual(errores, []);
  for (const falta of ['contacto', 'direccion', 'horario', 'servicios', 'resenas'])
    assert.ok(avisos.some((a) => a.includes(falta)), `falta aviso de ${falta}`);
  const html = generarHtml(datos);
  assert.doesNotMatch(html, /<nav/);
  assert.doesNotMatch(html, /id="servicios"/);
  assert.doesNotMatch(html, /class="boton/);
});

test('límite: campo «casi igual» se avisa como errata, no se acepta', () => {
  const { avisos } = validar({ nombre: 'X', telefonos: '+34 986 000 000', servicio: [] });
  assert.ok(avisos.some((a) => a.includes('«telefonos»')));
  assert.ok(avisos.some((a) => a.includes('«servicio»')));
});

test('seguridad: escapa HTML y bloquea enlaces que no son http(s)', () => {
  const { datos } = validar({ nombre: '<script>alert(1)</script>', lema: 'Tom & "Jerry"' });
  const html = generarHtml(datos);
  assert.doesNotMatch(html, /<script>alert/);
  assert.match(html, /&lt;script&gt;alert\(1\)&lt;\/script&gt;/);
  assert.match(html, /Tom &amp; &quot;Jerry&quot;/);
  assert.equal(escapar("'"), '&#39;');
  assert.equal(urlSegura('javascript:alert(1)'), null);
  assert.equal(urlSegura('data:text/html,x'), null);
  assert.equal(urlSegura('https://g.page/r/abc/review'), 'https://g.page/r/abc/review');
  // El JSON-LD no puede cerrar la etiqueta <script>
  assert.doesNotMatch(jsonLd({ ...datos, nombre: '</script><b>' , redes: [] }), /<\/script>/);
});

test('error: datos inválidos se rechazan con mensajes claros', () => {
  const { errores, datos } = validar({
    telefono: 'abc',
    email: 'no-es-email',
    mapa: 'javascript:void(0)',
    servicios: [{ texto: 'sin título' }],
    horario: 'L-V',
    colores: { acento: 'rojo' },
  });
  assert.equal(datos, null);
  for (const t of ['nombre', 'teléfono', 'email', '«mapa»', 'servicio nº 1', '«horario»', 'hexadecimal'])
    assert.ok(errores.some((e) => e.includes(t)), `falta error de ${t}`);
  assert.deepEqual(validar([]).datos, null);
});

test('contraste WCAG y avisos de colores', () => {
  assert.equal(contraste('#000000', '#ffffff'), 21);
  assert.equal(contraste('#fff', '#fff'), 1);
  const { avisos } = validar({ nombre: 'X', colores: { fondo: '#ffffff', texto: '#cccccc', acento: '#ffdd00' } });
  assert.ok(avisos.some((a) => a.startsWith('contraste texto/fondo')));
  assert.ok(avisos.some((a) => a.startsWith('contraste del botón')));
});

test('CLI: --ejemplo, genera, no pisa archivos ajenos y códigos de salida', () => {
  const dir = mkdtempSync(join(tmpdir(), 'plantilla-'));
  const ej = ejecutar(dir, '--ejemplo');
  assert.equal(ej.status, 0);
  writeFileSync(join(dir, 'negocio.json'), ej.stdout);
  const r = ejecutar(dir, 'negocio.json');
  assert.equal(r.status, 0, r.stderr);
  assert.match(readFileSync(join(dir, 'landing', 'index.html'), 'utf8'), /Panadería Ejemplo/);
  assert.equal(ejecutar(dir, 'negocio.json').status, 0); // regenerar lo propio sí

  writeFileSync(join(dir, 'landing', 'index.html'), '<p>mi web a mano</p>');
  const pisar = ejecutar(dir, 'negocio.json');
  assert.equal(pisar.status, 2);
  assert.match(pisar.stderr, /no lo creó esta herramienta/);
  assert.equal(ejecutar(dir, 'negocio.json', '--forzar').status, 0);

  writeFileSync(join(dir, 'malo.json'), '{"telefono":"abc"}');
  const malo = ejecutar(dir, 'malo.json', '--json');
  assert.equal(malo.status, 1);
  assert.equal(JSON.parse(malo.stdout).archivo, null);
  assert.equal(ejecutar(dir, 'no-existe.json').status, 2);
  assert.equal(ejecutar(dir, 'negocio.json', '--raro').status, 2);
});

test('sin lema, el titular es el nombre', () => {
  const html = generarHtml(validar({ nombre: 'Taller Mínimo' }).datos);
  assert.match(html, /<h1>Taller Mínimo<\/h1>/);
});
