# Arquitectura — Que significa "hacer un buen trabajo"

> Este documento define el estandar de calidad. Los agentes revisores
> evaluan codigo contra este archivo. Si no esta aqui, no es un requisito.

## Principios

<!-- PERSONALIZA: Define los principios arquitectonicos de tu proyecto. -->
<!-- Ejemplos comunes: -->

1. **Capas claras.** Describe la estructura de tu proyecto (capas, modulos,
   servicios, etc.). Indica que va en cada una y que NO debe mezclarse.

2. **Dependencias controladas.** Define que dependencias estan permitidas
   (solo stdlib, las listadas en package.json/requirements.txt/Cargo.toml, etc.).
   Si se necesita una nueva, primero se discute (estado `blocked`).

3. **Errores explicitos.** Las funciones que pueden fallar lanzan excepciones
   o devuelven errores tipados, no devuelven null/None/undefined silenciosamente.

4. **Principio de responsabilidad unica.** Cada modulo/archivo hace una sola
   cosa y la hace bien.

5. **Testabilidad.** Todo componente debe poder testearse de forma aislada.

## Estructura del proyecto

<!-- PERSONALIZA: Describe la estructura real de tu proyecto. -->
<!-- Ejemplo para una app web: -->

```
src/
  models/        # Modelos de datos / entidades
  services/      # Logica de negocio
  controllers/   # Endpoints / handlers
  utils/         # Funciones auxiliares reutilizables
tests/
  unit/          # Tests unitarios
  integration/   # Tests de integracion
```

## Flujo de datos

<!-- PERSONALIZA: Describe como fluyen los datos en tu sistema. -->
<!-- Ejemplo: -->

```
peticion → controller → service → model → database
                                ↓
                          response ← controller
```

## Que NO hacer

- No usar print/console.log para errores. Usa el sistema de logging/errores del proyecto.
- No mezclar logica de negocio con acceso a datos en el mismo archivo.
- No hacer llamadas a servicios externos directamente desde controllers/routes.
- No hardcodear valores que debieran ser configurables.
