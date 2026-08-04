# Verificacion — Como demostrar que el trabajo funciona

> Regla de oro: **el agente no dice "funciona", lo demuestra**.
> Toda feature termina con evidencia ejecutable, no con afirmaciones.

## Niveles de verificacion

### Nivel 1 — Tests unitarios (obligatorio)

Toda funcion/modulo publico en `src/` tiene al menos un test en `tests/` que:

1. Cubre el camino feliz.
2. Cubre al menos un camino de error si la funcion puede fallar.

<!-- PERSONALIZA: Define el comando para ejecutar tests. -->
<!-- Ejemplos: -->
<!--   npm test / pnpm test / yarn test -->
<!--   cargo test -->
<!--   go test ./... -->
<!--   python3 -m pytest -->
<!--   make test -->
<!--   dotnet test -->

Comando:
```bash
{{COMANDO_DE_TESTS}}
```

### Nivel 2 — Test de integracion (obligatorio para features de UI/API)

Las features que exponen interfaces (CLI, API, UI) se verifican ejecutandolas
de forma end-to-end:

```bash
# PERSONALIZA: Ejemplo de verificacion de integracion
{{EJEMPLO_INTEGRACION}}
```

### Nivel 3 — Smoke test manual (opcional pero recomendado)

Antes de cerrar la sesion, ejecuta un flujo end-to-end real contra un entorno
de prueba / temporal:

```bash
# PERSONALIZA: Flujo end-to-end de tu proyecto
{{EJEMPLO_SMOKE_TEST}}
```

### Nivel 4 — Trazabilidad de requirements (obligatorio para features con `"sdd": true`)

Cada `R<n>` de `specs/<name>/requirements.md` debe poder mapearse a al
menos un test concreto en `tests/`. El reviewer rechaza si falta cobertura.

El implementer documenta el mapa en `progress/impl_<name>.md`:

```markdown
## Trazabilidad
- R1 → `test_example_default`
- R2 → `test_example_limit`
- R3 → `test_example_custom`
```

## Anti-patrones (no hacer)

- "He anadido el comando, deberia funcionar." → falta test ejecutable.
- Test que solo verifica que la funcion no lanza excepcion. → tiene que
  comprobar el resultado concreto.
- Mock del filesystem/DB. → usa entornos reales aislados (temp dir, containers, etc.).
- Marcar la feature como `done` sin pasar `./init.sh`.

## Verificacion final antes de cerrar

```bash
./init.sh           # debe terminar con [OK] Entorno listo
```

Si `./init.sh` esta rojo, **no** marques nada como `done`. Anota el bloqueo
en `progress/current.md` con estado `blocked` en `feature_list.json`.
