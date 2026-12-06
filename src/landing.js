// Lógica pura: valida un negocio (objeto JSON) y genera una landing en un solo HTML.
// Sin disco ni red: todo entra como argumento y sale como valor.

const COLORES = { fondo: '#f7f4eb', texto: '#203d34', acento: '#a64e37' };
const HEX = /^#([0-9a-f]{3}|[0-9a-f]{6})$/i;
const CAMPOS = new Set([
  'nombre', 'categoria', 'lema', 'descripcion', 'servicios', 'telefono', 'whatsapp', 'email',
  'direccion', 'mapa', 'horario', 'resenas', 'web', 'redes', 'colores', 'aviso', 'idioma',
]);

export function escapar(texto) {
  return String(texto)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

// Solo http(s): evita javascript:, data:, etc. en enlaces que vienen del JSON.
export function urlSegura(valor) {
  if (typeof valor !== 'string') return null;
  try {
    const u = new URL(valor.trim());
    return u.protocol === 'https:' || u.protocol === 'http:' ? u.href : null;
  } catch {
    return null;
  }
}

// «+34 986 00 00 00» → «+34986000000». null si no hay entre 6 y 15 dígitos.
export function telefonoLimpio(valor) {
  if (typeof valor !== 'string' && typeof valor !== 'number') return null;
  const s = String(valor).trim();
  if (/[a-z]/i.test(s)) return null;
  const digitos = s.replace(/\D/g, '');
  if (digitos.length < 6 || digitos.length > 15) return null;
  return (s.startsWith('+') || s.startsWith('00') ? '+' : '') + digitos.replace(/^00/, '');
}

// wa.me exige el número internacional sin «+» ni ceros iniciales.
export function enlaceWhatsapp(valor) {
  const t = telefonoLimpio(valor);
  if (!t) return null;
  if (!t.startsWith('+')) return { aviso: 'whatsapp sin prefijo internacional (por ejemplo +34): wa.me no lo abrirá' };
  return { url: `https://wa.me/${t.slice(1)}` };
}

function luminancia(hex) {
  let h = hex.slice(1);
  if (h.length === 3) h = [...h].map((c) => c + c).join('');
  const [r, g, b] = [0, 2, 4].map((i) => {
    const c = parseInt(h.slice(i, i + 2), 16) / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

// Contraste WCAG 2: de 1 a 21. 4,5 es el mínimo para texto normal.
export function contraste(a, b) {
  const [x, y] = [luminancia(a), luminancia(b)].sort((m, n) => n - m);
  return Math.round(((x + 0.05) / (y + 0.05)) * 100) / 100;
}

const texto = (v) => (typeof v === 'string' && v.trim() ? v.trim() : null);

// Devuelve { errores, avisos, datos } con los datos ya normalizados.
export function validar(negocio) {
  const errores = [];
  const avisos = [];
  if (!negocio || typeof negocio !== 'object' || Array.isArray(negocio)) {
    return { errores: ['el archivo debe ser un objeto JSON: { "nombre": "…" }'], avisos, datos: null };
  }
  for (const k of Object.keys(negocio)) {
    if (!CAMPOS.has(k)) avisos.push(`campo desconocido «${k}»: se ignora (¿una errata?)`);
  }
  const d = { nombre: texto(negocio.nombre) };
  if (!d.nombre) errores.push('falta «nombre»');
  for (const k of ['categoria', 'lema', 'descripcion', 'direccion', 'aviso']) d[k] = texto(negocio[k]);
  d.idioma = /^[a-z]{2}(-[A-Z]{2})?$/.test(negocio.idioma || '') ? negocio.idioma : 'es';

  d.servicios = [];
  if (negocio.servicios !== undefined) {
    if (!Array.isArray(negocio.servicios)) errores.push('«servicios» debe ser una lista');
    else
      negocio.servicios.forEach((s, i) => {
        const titulo = texto(typeof s === 'string' ? s : s?.titulo);
        if (!titulo) return errores.push(`servicio nº ${i + 1} sin «titulo»`);
        d.servicios.push({ titulo, texto: texto(s?.texto), precio: texto(s?.precio) });
      });
  }

  d.horario = [];
  if (negocio.horario !== undefined) {
    if (!Array.isArray(negocio.horario)) errores.push('«horario» debe ser una lista de { "dias", "horas" }');
    else
      negocio.horario.forEach((h, i) => {
        const dias = texto(h?.dias);
        const horas = texto(h?.horas);
        if (!dias || !horas) return errores.push(`horario nº ${i + 1}: faltan «dias» u «horas»`);
        d.horario.push({ dias, horas });
      });
  }

  if (negocio.telefono !== undefined) {
    d.telefono = telefonoLimpio(negocio.telefono);
    if (!d.telefono) errores.push(`teléfono no válido: «${negocio.telefono}»`);
    else d.telefonoVisible = String(negocio.telefono).trim();
  }
  if (negocio.whatsapp !== undefined) {
    const w = enlaceWhatsapp(negocio.whatsapp);
    if (!w) errores.push(`whatsapp no válido: «${negocio.whatsapp}»`);
    else if (w.aviso) avisos.push(w.aviso);
    else d.whatsapp = w.url;
  }
  if (negocio.email !== undefined) {
    if (/^[^\s@<>"]+@[^\s@<>"]+\.[a-z]{2,}$/i.test(String(negocio.email).trim())) d.email = String(negocio.email).trim();
    else errores.push(`email no válido: «${negocio.email}»`);
  }
  for (const k of ['mapa', 'resenas', 'web']) {
    if (negocio[k] === undefined) continue;
    d[k] = urlSegura(negocio[k]);
    if (!d[k]) errores.push(`«${k}» debe ser una dirección http(s) completa`);
  }
  d.redes = [];
  if (negocio.redes !== undefined) {
    if (!Array.isArray(negocio.redes)) errores.push('«redes» debe ser una lista de { "nombre", "url" }');
    else
      negocio.redes.forEach((r, i) => {
        const url = urlSegura(r?.url);
        const nombre = texto(r?.nombre);
        if (!url || !nombre) return errores.push(`red nº ${i + 1}: necesita «nombre» y una «url» http(s)`);
        d.redes.push({ nombre, url });
      });
  }

  d.colores = { ...COLORES };
  if (negocio.colores !== undefined) {
    for (const [k, v] of Object.entries(negocio.colores || {})) {
      if (!(k in COLORES)) avisos.push(`color desconocido «${k}»: usa fondo, texto o acento`);
      else if (!HEX.test(v)) errores.push(`color «${k}» debe ser hexadecimal (#1a2b3c): «${v}»`);
      else d.colores[k] = v;
    }
  }
  if (!errores.some((e) => e.startsWith('color'))) {
    const c1 = contraste(d.colores.texto, d.colores.fondo);
    const c2 = contraste(d.colores.acento, '#ffffff');
    if (c1 < 4.5) avisos.push(`contraste texto/fondo ${c1}:1, por debajo de 4,5:1 (se lee mal)`);
    if (c2 < 4.5) avisos.push(`contraste del botón (blanco sobre acento) ${c2}:1, por debajo de 4,5:1`);
  }

  // El campo ausente es información: lo que un cliente busca primero.
  if (!d.telefono && !d.whatsapp && !d.email) avisos.push('sin forma de contacto (telefono, whatsapp o email)');
  if (!d.direccion) avisos.push('sin «direccion»: no saldrá en el pie ni en los datos para buscadores');
  if (!d.horario.length) avisos.push('sin «horario»');
  if (!d.servicios.length) avisos.push('sin «servicios»');
  if (!d.resenas) avisos.push('sin enlace de «resenas» (por ejemplo, el de reseñas de Google)');
  return { errores, avisos, datos: errores.length ? null : d };
}

// Datos estructurados schema.org/LocalBusiness. Solo lo que hay; nada inventado.
export function jsonLd(d) {
  const o = { '@context': 'https://schema.org', '@type': 'LocalBusiness', name: d.nombre };
  if (d.descripcion || d.lema) o.description = d.descripcion || d.lema;
  if (d.telefono) o.telephone = d.telefono;
  if (d.email) o.email = d.email;
  if (d.direccion) o.address = d.direccion;
  if (d.web) o.url = d.web;
  if (d.mapa) o.hasMap = d.mapa;
  const mismos = [d.resenas, ...d.redes.map((r) => r.url)].filter(Boolean);
  if (mismos.length) o.sameAs = mismos;
  // «<» escapado para que el texto no pueda cerrar la etiqueta <script>.
  return JSON.stringify(o, null, 2).replace(/</g, '\\u003c');
}

function css(c) {
  return `*{box-sizing:border-box}
:root{--fondo:${c.fondo};--texto:${c.texto};--acento:${c.acento}}
body{margin:0;background:var(--fondo);color:var(--texto);font-family:system-ui,-apple-system,"Segoe UI",sans-serif;line-height:1.55}
a{color:inherit}
a:focus-visible{outline:3px solid var(--acento);outline-offset:3px}
.saltar{position:absolute;left:1rem;top:0;transform:translateY(-120%);background:#fff;color:#000;padding:.5rem}
.saltar:focus{transform:none}
.caja{width:min(1080px,calc(100% - 40px));margin-inline:auto}
header.caja{display:flex;justify-content:space-between;align-items:center;gap:1rem;min-height:72px;border-bottom:1px solid color-mix(in srgb,var(--texto) 18%,transparent)}
.marca{font-weight:800;font-size:1.25rem;text-decoration:none;letter-spacing:-.02em}
nav{display:flex;gap:1.25rem;font-weight:600;font-size:.95rem}
nav a{text-decoration:none;padding:.5rem 0}
nav a:hover{text-decoration:underline}
.portada{padding:clamp(48px,9vw,110px) 0 clamp(36px,6vw,72px)}
.etiqueta{text-transform:uppercase;letter-spacing:.12em;font-size:.75rem;font-weight:800;color:var(--acento);margin:0 0 .75rem}
h1{font-size:clamp(2.4rem,7vw,4.8rem);line-height:1.02;letter-spacing:-.04em;margin:0;max-width:16ch}
h2{font-size:clamp(1.6rem,3.5vw,2.3rem);letter-spacing:-.03em;margin:0 0 1rem}
h3{margin:0 0 .35rem;font-size:1.15rem}
.lema{font-size:clamp(1.05rem,2vw,1.3rem);max-width:46ch;opacity:.85;margin:1rem 0 1.6rem}
.botones{display:flex;flex-wrap:wrap;gap:.6rem}
.boton{display:inline-flex;align-items:center;min-height:48px;padding:.7rem 1.1rem;border-radius:.6rem;background:var(--acento);color:#fff;font-weight:700;text-decoration:none}
.boton.sec{background:transparent;color:inherit;border:2px solid currentColor}
section{padding:clamp(28px,5vw,56px) 0;border-top:1px solid color-mix(in srgb,var(--texto) 18%,transparent)}
.tarjetas{display:grid;grid-template-columns:repeat(auto-fit,minmax(220px,1fr));gap:.9rem;list-style:none;padding:0;margin:0}
.tarjetas li{background:color-mix(in srgb,var(--texto) 7%,var(--fondo));border-radius:.8rem;padding:1.1rem}
.tarjetas p{margin:0;opacity:.85}
.precio{display:block;margin-top:.6rem;font-weight:700}
.datos{display:grid;grid-template-columns:repeat(auto-fit,minmax(240px,1fr));gap:1.5rem}
dl{margin:0}dl div{display:flex;justify-content:space-between;gap:1rem;padding:.4rem 0;border-bottom:1px solid color-mix(in srgb,var(--texto) 14%,transparent)}
dd{margin:0;font-weight:600;text-align:right}
footer{padding:1.5rem 0 2.5rem;font-size:.9rem;opacity:.8;border-top:1px solid color-mix(in srgb,var(--texto) 18%,transparent)}
.aviso{font-size:.85rem;opacity:.75}
@media (max-width:560px){nav{display:none}}
@media (prefers-reduced-motion:no-preference){.boton{transition:filter .15s}.boton:hover{filter:brightness(1.1)}}`;
}

export function generarHtml(d) {
  const e = escapar;
  const tel = d.telefono ? `tel:${d.telefono}` : null;
  const llamar = [];
  if (d.whatsapp) llamar.push(`<a class="boton" href="${e(d.whatsapp)}">Escríbenos por WhatsApp</a>`);
  if (tel) llamar.push(`<a class="boton${d.whatsapp ? ' sec' : ''}" href="${e(tel)}">Llamar ${e(d.telefonoVisible)}</a>`);
  if (!llamar.length && d.email) llamar.push(`<a class="boton" href="mailto:${e(d.email)}">Escríbenos</a>`);
  if (d.resenas) llamar.push(`<a class="boton sec" href="${e(d.resenas)}">Déjanos una reseña</a>`);

  const nav = [];
  if (d.servicios.length) nav.push('<a href="#servicios">Servicios</a>');
  if (d.horario.length || d.direccion) nav.push('<a href="#visitanos">Visítanos</a>');
  if (tel || d.email || d.whatsapp) nav.push('<a href="#contacto">Contacto</a>');

  const servicios = d.servicios.length
    ? `<section id="servicios" class="caja"><h2>Servicios</h2><ul class="tarjetas">${d.servicios
        .map(
          (s) =>
            `<li><h3>${e(s.titulo)}</h3>${s.texto ? `<p>${e(s.texto)}</p>` : ''}${
              s.precio ? `<span class="precio">${e(s.precio)}</span>` : ''
            }</li>`,
        )
        .join('')}</ul></section>`
    : '';

  const horario = d.horario.length
    ? `<div><h3>Horario</h3><dl>${d.horario
        .map((h) => `<div><dt>${e(h.dias)}</dt><dd>${e(h.horas)}</dd></div>`)
        .join('')}</dl></div>`
    : '';
  const donde = d.direccion
    ? `<div><h3>Dónde estamos</h3><address>${e(d.direccion)}</address>${
        d.mapa ? `<p><a href="${e(d.mapa)}">Cómo llegar ↗</a></p>` : ''
      }</div>`
    : '';
  const visitanos = horario || donde ? `<section id="visitanos" class="caja"><h2>Visítanos</h2><div class="datos">${horario}${donde}</div></section>` : '';

  const contactos = [];
  if (tel) contactos.push(`<li>Teléfono: <a href="${e(tel)}">${e(d.telefonoVisible)}</a></li>`);
  if (d.whatsapp) contactos.push(`<li>WhatsApp: <a href="${e(d.whatsapp)}">abrir chat</a></li>`);
  if (d.email) contactos.push(`<li>Email: <a href="mailto:${e(d.email)}">${e(d.email)}</a></li>`);
  if (d.web) contactos.push(`<li>Web: <a href="${e(d.web)}">${e(d.web)}</a></li>`);
  for (const r of d.redes) contactos.push(`<li>${e(r.nombre)}: <a href="${e(r.url)}">${e(r.url)}</a></li>`);
  const contacto = contactos.length ? `<section id="contacto" class="caja"><h2>Contacto</h2><ul>${contactos.join('')}</ul></section>` : '';

  const descripcion = d.descripcion || d.lema || d.nombre;
  return `<!doctype html>
<html lang="${e(d.idioma)}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${e(d.nombre)}${d.categoria ? ` · ${e(d.categoria)}` : ''}</title>
<meta name="description" content="${e(descripcion)}">
<meta property="og:title" content="${e(d.nombre)}">
<meta property="og:description" content="${e(descripcion)}">
<meta name="generator" content="plantilla-landing">
<meta name="theme-color" content="${e(d.colores.fondo)}">
<style>
${css(d.colores)}
</style>
<script type="application/ld+json">
${jsonLd(d)}
</script>
</head>
<body>
<a class="saltar" href="#contenido">Saltar al contenido</a>
<header class="caja"><a class="marca" href="#">${e(d.nombre)}</a>${nav.length ? `<nav aria-label="Secciones">${nav.join('')}</nav>` : ''}</header>
<main id="contenido">
<div class="portada caja">${d.categoria ? `<p class="etiqueta">${e(d.categoria)}</p>` : ''}<h1>${e(d.lema || d.nombre)}</h1>${
    d.descripcion ? `<p class="lema">${e(d.descripcion)}</p>` : ''
  }${
    llamar.length ? `<div class="botones">${llamar.join('')}</div>` : ''
  }</div>
${servicios}
${visitanos}
${contacto}
</main>
<footer class="caja"><strong>${e(d.nombre)}</strong>${d.direccion ? ` · ${e(d.direccion)}` : ''}${
    d.aviso ? `<p class="aviso">${e(d.aviso)}</p>` : ''
  }</footer>
</body>
</html>
`;
}

export const EJEMPLO = {
  nombre: 'Panadería Ejemplo',
  categoria: 'Panadería artesana',
  lema: 'Pan de masa madre recién hecho cada mañana.',
  descripcion: 'Horno de barrio con pan, empanadas y bollería del día.',
  servicios: [
    { titulo: 'Pan de masa madre', texto: 'Fermentación lenta de 24 horas.', precio: 'desde 2,50 €' },
    { titulo: 'Empanadas por encargo', texto: 'De zamburiñas, atún o carne. Avisa con un día.' },
    { titulo: 'Desayunos', texto: 'Café y bollería para llevar.' },
  ],
  telefono: '+34 000 000 000',
  whatsapp: '+34 000 000 000',
  direccion: 'Calle Ejemplo 1, 36000 Ciudad',
  mapa: 'https://www.openstreetmap.org/',
  horario: [
    { dias: 'Lunes a viernes', horas: '8:00–14:00 y 17:00–20:00' },
    { dias: 'Sábado', horas: '8:00–14:00' },
    { dias: 'Domingo', horas: 'Cerrado' },
  ],
  colores: { fondo: '#f7f4eb', texto: '#2b2118', acento: '#9a3d1f' },
  aviso: 'Negocio ficticio: datos de ejemplo.',
};
