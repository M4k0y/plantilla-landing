# plantilla-landing

Convierte un `negocio.json` en la landing de un negocio local: un solo `index.html` responsive, accesible, sin JavaScript y con datos para buscadores (schema.org `LocalBusiness`). Sin dependencias, Node 18 o superior.

![Landing generada con la demo ficticia «Bruma»](captura.jpg)

## En 30 segundos

```bash
npx github:M4k0y/plantilla-landing --ejemplo > negocio.json
npx github:M4k0y/plantilla-landing negocio.json
```

Edita `negocio.json` con los datos del negocio, vuelve a ejecutar el segundo comando y abre `landing/index.html`. Para publicarla basta con subir esa carpeta a cualquier alojamiento estático (GitHub Pages, Netlify, el servidor del cliente…).

Ejemplo de salida:

```
! sin «direccion»: no saldrá en el pie ni en los datos para buscadores
! sin enlace de «resenas» (por ejemplo, el de reseñas de Google)
✓ landing/index.html (ábrelo en el navegador)
```

## Campos de `negocio.json`

Solo `nombre` es obligatorio. Lo que falta no se inventa: la sección no aparece y sale un aviso (`!`).

| Campo | Qué es |
|---|---|
| `nombre` | Nombre del negocio (cabecera, título, pie) |
| `categoria` | «Panadería artesana», «Taller mecánico»… |
| `lema` | Frase principal; es el titular grande. Sin lema, el titular es el nombre |
| `descripcion` | Una o dos frases debajo del titular |
| `servicios` | Lista de `{ "titulo", "texto", "precio" }` (texto y precio opcionales) |
| `telefono`, `whatsapp`, `email` | Botones de contacto. WhatsApp necesita prefijo internacional (`+34…`) |
| `direccion`, `mapa` | Dirección y enlace «Cómo llegar» |
| `horario` | Lista de `{ "dias", "horas" }` |
| `resenas` | Enlace para dejar una reseña (por ejemplo, el de Google) |
| `web`, `redes` | Web y lista de `{ "nombre", "url" }` |
| `colores` | `{ "fondo", "texto", "acento" }` en hexadecimal; avisa si el contraste baja de 4,5:1 (WCAG AA) |
| `aviso` | Texto pequeño del pie (por ejemplo, «Demo ficticia») |
| `idioma` | `es` por defecto |

Opciones: `--salida carpeta` (por defecto `landing`), `--json` (informe para scripts), `--forzar`. No sobrescribe un `index.html` que no haya creado esta herramienta salvo con `--forzar`.

Códigos de salida: `0` generada, `1` el JSON tiene errores (no se escribe nada), `2` error de uso.

## Límites

- Una sola página, sin formulario, sin imágenes ni galería y sin carta/menú: para eso, edita el HTML generado.
- Solo acepta enlaces `http(s)`; todo el texto se escapa, así que no admite HTML dentro de los campos.
- Usa `color-mix()` de CSS: navegadores de 2023 en adelante (Chrome 111, Safari 16.2, Firefox 113). En navegadores más antiguos se pierden los fondos suaves de las tarjetas, no el contenido.
- No comprueba que el teléfono, la dirección o los enlaces existan de verdad: revisa los datos con el negocio antes de publicar.
- No aloja la página ni registra dominios.

## Privacidad

Lee tu `negocio.json` y escribe un archivo; no usa la red (`npx` sí, para descargar la herramienta). La página generada no carga nada de terceros: ni fuentes, ni analítica, ni cookies.

Tests: `npm test`. Licencia: MIT.
