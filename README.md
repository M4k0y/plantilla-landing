# plantilla-landing

[![Tests](https://github.com/M4k0y/plantilla-landing/actions/workflows/tests.yml/badge.svg)](https://github.com/M4k0y/plantilla-landing/actions/workflows/tests.yml)

Turns a small JSON file into a landing page for a local business: one responsive, accessible `index.html` with no JavaScript and schema.org `LocalBusiness` data. No dependencies. Node 18 or later.

*Field names and command output are in Spanish.*

![Landing page generated from the fictional demo business "Bruma"](captura.jpg)

## Use it

```bash
npx github:M4k0y/plantilla-landing --ejemplo > negocio.json
npx github:M4k0y/plantilla-landing negocio.json
```

Edit `negocio.json`, run the second command again and open `landing/index.html`. Any static host can serve that folder.

## Fields

Only `nombre` (name) is required. Missing data is never invented: the section is left out and you get a warning.

| Field | Meaning |
|---|---|
| `nombre`, `categoria` | Business name and type |
| `lema`, `descripcion` | Headline and short description |
| `servicios` | List of `{ "titulo", "texto", "precio" }` |
| `telefono`, `whatsapp`, `email` | Contact buttons (WhatsApp needs the country code) |
| `direccion`, `mapa`, `horario` | Address, map link and opening hours |
| `resenas`, `web`, `redes` | Review link, website and social links |
| `colores` | `fondo`, `texto`, `acento` in hex; warns below WCAG AA contrast |
| `aviso`, `idioma` | Footer note and page language (default `es`) |

Options: `--salida folder`, `--json`, `--forzar`. It will not overwrite an `index.html` it did not create unless you pass `--forzar`.

## Limits

- One page: no form, gallery or menu.
- Only `http(s)` links, and all text is escaped.
- It uses CSS `color-mix()` (browsers from 2023 on).
- It does not verify phone numbers, addresses or links, and it does not host the page.

Exit code: 0 generated, 1 errors in the JSON, 2 usage error. Tests: `npm test`.

## About

I built it with help from Claude. More of my work: **[m4k0y.github.io](https://m4k0y.github.io)**

MIT license.
