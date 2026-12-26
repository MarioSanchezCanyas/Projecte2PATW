# Accesibilidad

## Medidas incorporadas

PokéManager incorpora las siguientes medidas de accesibilidad:

- idioma principal definido mediante `html lang="es"`;
- enlace de salto al contenido principal;
- navegación identificada con elementos `nav` y nombres accesibles;
- formularios principales asociados a sus etiquetas mediante `label for`;
- controles de icono con contexto mediante `aria-label`;
- estados de navegación y acciones representados con atributos ARIA como
  `aria-current`, `aria-pressed` y `aria-expanded`;
- mensajes de carga, error y operación mediante `role`, `aria-live` o estados
  equivalentes;
- foco visible con contorno y adaptación a `prefers-reduced-motion`;
- ajustes para `prefers-contrast: more` y `forced-colors: active`;
- controles principales con áreas visuales de al menos 40 px en una dimensión
  o 40 × 40 px; navegación móvil de 48 px de altura.

## Contraste

Se realizó una comprobación representativa de contraste sobre combinaciones
principales:

| Uso | Ratio aproximado |
|---|---:|
| Primario sobre blanco | 6,47:1 |
| Texto principal claro sobre fondo oscuro | 13,15:1 |
| Texto secundario sobre fondo oscuro | 7,71:1 |
| Texto secundario sobre tarjeta oscura | 6,42:1 |
| Texto rosa sobre fondo oscuro | 8,58:1 |

Los pares comprobados cumplen AA para texto normal (4,5:1). Esta revisión no
constituye por sí sola una auditoría completa de todas las pantallas,
componentes, estados dinámicos y sprites.

## Alcance y limitaciones

La implementación tiene en cuenta los criterios generales de WCAG 2.2, pero
la conformidad final no se declara sin una auditoría completa en navegador.
Quedan documentadas las siguientes comprobaciones como pendiente de verificación
formal:

- recorrido completo únicamente con teclado;
- navegación y mensajes comprobados con lector de pantalla;
- auditoría automatizada con herramientas como Lighthouse o axe;
- comprobación visual en modo claro y oscuro;
- recorrido en móvil, tablet y escritorio;
- revisión de zoom, estados deshabilitados, overlays y contenido dinámico.

Una herramienta automática no certifica por sí sola la conformidad WCAG 2.2.
