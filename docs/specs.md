# Spec Driven Development (SDD)

> Este proyecto sigue un flujo Kiro-style: requirements → design → tasks → code.
> El codigo no se escribe hasta que el spec esta aprobado por un humano.

## Estructura

Cada feature nueva (`"sdd": true` en `feature_list.json`) tiene una carpeta
dedicada en cuanto deja `pending`:

```
specs/<feature-name>/
├── requirements.md   # QUE se necesita (EARS notation)
├── design.md         # COMO se construira (decisiones tecnicas)
└── tasks.md          # PASOS concretos a implementar
```

El `feature-name` coincide con el campo `name` de `feature_list.json`.

## Estados de una feature

| Estado         | Significado                                                    |
|----------------|----------------------------------------------------------------|
| `pending`      | Sin spec. El `spec_author` es el primero en actuar.            |
| `spec_ready`   | Spec drafted. Esperando aprobacion humana. NO se toca codigo.  |
| `in_progress`  | Spec aprobado. `implementer` trabajando.                       |
| `done`         | Codigo verde, `reviewer` aprobo, sesion cerrada.               |
| `blocked`      | Atascado. Razon en `progress/current.md`.                      |

## La puerta de aprobacion humana

El flujo automatico se detiene **una vez**: cuando el `spec_author` termina
sus tres archivos, marca la feature como `spec_ready` y para. El humano
lee `specs/<feature>/` y dice "aprobado" (o pide cambios).

Solo entonces el `leader` transiciona `spec_ready → in_progress` y lanza
el `implementer`.

```
pending → [spec_author] → spec_ready → ⏸ HUMANO → in_progress → [implementer → reviewer] → done
```

## requirements.md — EARS estricto

Las requirements se redactan en **EARS** (Easy Approach to Requirements
Syntax). Cada requirement es un parrafo numerado con uno de estos cinco
patrones:

| Patron         | Plantilla                                                   |
|----------------|-------------------------------------------------------------|
| **Ubicuo**     | `El sistema DEBE <accion>.`                                 |
| **Evento**     | `CUANDO <disparador>, el sistema DEBE <accion>.`            |
| **Estado**     | `MIENTRAS <estado>, el sistema DEBE <accion>.`              |
| **Opcional**   | `DONDE <feature opcional>, el sistema DEBE <accion>.`       |
| **No deseado** | `SI <evento no deseado> ENTONCES el sistema DEBE <accion>.` |

Reglas duras:

- Cada requirement tiene un id estable: `R1`, `R2`, ...
- Cada requirement DEBE ser verificable por al menos un test concreto.
- No mezcles varios `DEBE` en un mismo requirement. Si hay mas de uno, parte.
- No uses verbos blandos ("podria", "puede", "soporta"). Solo `DEBE` / `NO DEBE`.

Ejemplo:

```markdown
## R1
CUANDO el usuario ejecuta `mi-comando`, el sistema DEBE
mostrar la lista de resultados ordenados por defecto.

## R2
SI el flag `--limite` recibe un valor <= 0 ENTONCES el sistema DEBE
imprimir un mensaje de error en stderr y salir con codigo != 0.
```

## design.md — decisiones tecnicas

Captura **antes** de tocar codigo:

- Que archivos se crean / modifican.
- Que firmas nuevas aparecen (funciones, clases, comandos).
- Que excepciones/tipos se reutilizan o se anyaden.
- Que alternativa se descarto y por que (minimo una).

NO es ingenieria desde primeros principios — apoyate en
`docs/architecture.md` y `docs/conventions.md`. El `design.md` documenta los
puntos donde tu feature roza la frontera de esas reglas.

## tasks.md — checklist ejecutable

Pasos discretos en orden, cada uno con checkbox. Cada task referencia al
menos un `R<n>` que cubre.

Ejemplo:

```markdown
- [ ] T1 — Anadir `cmd_ejemplo` en el modulo principal. Cubre: R1, R3.
- [ ] T2 — Registrar subcomando con flag `--limite`. Cubre: R1, R2.
- [ ] T3 — Anadir `test_ejemplo_default` en tests. Cubre: R1.
- [ ] T4 — Anadir `test_ejemplo_limite_invalido` en tests. Cubre: R2.
```

El `implementer` marca `[x]` cada task al completarla. El `reviewer`
rechaza si queda alguna `[ ]` sin justificacion documentada.

## Trazabilidad (regla dura)

- Cada test en `tests/` debe poder mapearse a un `R<n>` de su spec.
- Cada `R<n>` debe tener al menos un test concreto.
- El `reviewer` comprueba esta correspondencia explicitamente y rechaza
  si falta.

El `implementer` documenta el mapa en `progress/impl_<name>.md`:

```markdown
## Trazabilidad
- R1 → `test_ejemplo_default`
- R2 → `test_ejemplo_limite_invalido`
- R3 → `test_ejemplo_custom`
```

## Cuando NO aplica SDD

Las features con `"sdd": false` o sin el campo `sdd` NO tienen spec.
SDD solo se aplica hacia adelante. Puedes tener features legacy sin spec
mientras el proyecto crece.
