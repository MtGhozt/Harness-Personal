# Testing — {{PROJECT_NAME}}

El comando de gate vive en `AGENTS.md` (sección "Gate"). Correlo en modo quieto antes de cada
commit de código; ante una falla, mirá solo el primer error.

## Qué testear y cómo

- Bug: primero un test que falle por el motivo reportado, correrlo en rojo, después el fix mínimo.
- Lógica en funciones puras (parsers, cálculos, decisiones) y se testea eso.

<!-- TODO: dónde viven los tests, cómo se nombran, helpers y fixtures del proyecto. -->

## Qué no se puede testear acá

<!-- TODO: lo que va al reporte como "no verificado a ojo" (pixeles, audio, hardware, apps externas). -->

## Tests ignorados o manuales

<!-- TODO: tests que no corren en el gate y cómo correrlos a mano. -->
