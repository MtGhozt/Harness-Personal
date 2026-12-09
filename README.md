# Harness-Personal

Un harness para trabajar con agentes de código (Cursor, Claude, Copilot, Junie,
OpenCode) en proyectos personales. Se separa en un **core** compartido y dos
**perfiles** de adopción:

| Pieza | Para quién | Qué trae |
|---|---|---|
| **core** | todos | Reglas duras (encoding, PowerShell, git), formato de lecciones, presupuesto de tokens, punteros por herramienta, launchers. |
| **`lite`** (default) | proyectos personales | `AGENTS.md` + `docs/harness/` (lecciones, arquitectura, features, testing, roadmap). TDD y trabajo proporcional. |
| **`sdd`** (opt-in) | repos grandes con varias features en paralelo | Control-plane Spec-Driven Development: `feature_list.json`, `specs/`, `knowledge/`, roles en `agents/`, `CHECKPOINTS.md`, `progress/`. |

El camino normal es `lite`. `sdd` solo vale la pena cuando el repo necesita
puertas humanas de aprobación y memoria con niveles de confianza.

## Perfil `lite`: TDD + trabajo proporcional

- **Test-first** cuando existe un test determinista y un resultado claro:
  RED visible → implementar → GREEN → refactor. Un test RED por regla pedida y
  uno de regresión por comando u opción tocada. Si no hay test significativo,
  se explica la excepción y se corre el gate igual. Nada de tests de relleno.
- **Proporcional:** lo chico y entendido se hace en línea, sin documento de
  tarea. Un único `docs/harness/progress/<nombre>.md` solo cuando el trabajo no
  se pueda retomar con el pedido + `git diff`.
- **El chat principal trabaja en línea.** Delega a un subagente pineado solo
  con un motivo nombrado (exploración larga, escritores en paralelo en archivos
  disjuntos, chat que hay que partir, verificación independiente de un cambio
  de alto riesgo). El número de archivos no decide.
- **Lecciones:** errores de flujo del agente → `docs/harness/LESSONS.md`; bugs
  visibles del producto → `docs/harness/ERRORS.md` (opcional; si el síntoma
  coincide, empezá por ese fix). Formato: síntoma → causa → fix + commit → guarda.

## Perfil `sdd`: control-plane determinista

- Máquina de estados con guardas:
  `pending → spec_ready → in_progress → done` (+ `blocked`).
- Comandos: `status`, `next`, `promote`, `approve` (puerta humana),
  `validate`, `tasks`, `review`, `context`, `learn`.
- Conocimiento persistente con ciclo de confianza:
  `descubierto → UNVALIDATED → revisado → TRUSTED → (SUPERSEDED)`.
  `harness context` nunca presenta lo `UNVALIDATED` como autoritativo.
- Todo el layout sale de `harness.config.json`.

`knowledge/`, `specs/`, `feature_list.json`, `docs/harness/LESSONS.md` y
`docs/harness/ERRORS.md` pertenecen al proyecto: el harness los siembra vacíos
una vez y nunca los vuelve a escribir.

## Plantillas

```
templates/
  manifest.json   qué archivo va a dónde, en qué perfil y en qué modo
  core/           reglas duras, convenciones, LESSONS, punteros por herramienta
  lite/           AGENTS.md + esqueletos de docs/harness/
  sdd/            control-plane SDD (feature_list, specs, knowledge, agents, ...)
```

Cada entrada del manifest tiene un modo:

- `managed`: el archivo entero es del harness (`CLAUDE.md`, `.junie/guidelines.md`,
  `.github/copilot-instructions.md`, `.cursor/rules/<proyecto>.mdc`).
- `block`: solo el bloque entre `<!-- harness:core:begin -->` y
  `<!-- harness:core:end -->` es del harness; stack, mapa del repo y gate son del
  proyecto (`AGENTS.md`, convenciones, `.cursor/agents/<proyecto>-step|hard.md`).
- `seed`: se copia una vez y es del proyecto (`LESSONS.md`, `ERRORS.md`,
  `knowledge/`, `specs/`, esqueletos de docs).

Los punteros por herramienta son de una línea y apuntan a `AGENTS.md`. Las
plantillas de `.cursor/agents/` traen `model: TODO-pinear-modelo`: pineá un
modelo concreto antes de usarlas. `.cursorrules` está deprecado en Cursor y ya
no se incluye; usá `.cursor/rules/<proyecto>.mdc` (con `alwaysApply: true`).

## Requisitos

- Node.js >= 22.6 (TypeScript con `--experimental-strip-types`). Cero
  dependencias en runtime.
- Ni `bash` ni `python3` son obligatorios en Windows.

## Uso

Desde la raíz de **tu** proyecto (el harness resuelve rutas relativas al
directorio actual; los launchers no lo cambian):

```powershell
# PowerShell
C:\ruta\a\Harness-Personal\bin\harness.ps1 status

# cmd
C:\ruta\a\Harness-Personal\bin\harness.cmd status
```

```bash
# sh / Git Bash
/ruta/a/Harness-Personal/bin/harness status

# o directo con node
node --experimental-strip-types /ruta/a/Harness-Personal/harness/run.ts status
```

## Adoptar en un repo nuevo

```powershell
Set-Location C:\ruta\a\mi-repo
C:\ruta\a\Harness-Personal\bin\harness.ps1 init . --name "Mi Proyecto"   # perfil lite
# opt-in para repos grandes:  ... init . --name "Mi Proyecto" --profile sdd
```

1. `init` copia core + perfil, pone el nombre del proyecto y deja los `TODO`
   para completar. No pisa archivos que ya existan (los lista como
   "existe, no se pisa") y no trae lecciones ni knowledge de otros repos.
   `--dry-run` muestra el plan sin escribir.
2. Completá en `AGENTS.md` la descripción, el stack, el mapa del repo y el
   comando de gate. Pineá un modelo en `.cursor/agents/<proyecto>-step.md` y
   `-hard.md`.
3. `harness doctor .` (solo lectura): archivos core presentes, UTF-8 sin BOM
   y LF, gate configurado, modelos pineados. Sin red ni telemetría.
4. Commiteá con `git add` de lo generado, incluido `.harness/state.json`
   (`.harness/backup/` queda ignorado).

## Actualizar el core en un repo ya adoptado

```powershell
C:\ruta\a\Harness-Personal\bin\harness.ps1 sync . --core-only           # dry-run: muestra el plan
C:\ruta\a\Harness-Personal\bin\harness.ps1 sync . --core-only --write   # aplica
```

- Solo toca lo `managed` y los bloques `harness:core`. Nunca escribe
  `docs/harness/LESSONS.md`, `docs/harness/ERRORS.md`, `knowledge/`, `specs/`,
  `feature_list.json` ni las secciones de stack, mapa y gate de `AGENTS.md`.
- Si editaste un archivo o bloque core, lo deja como está y avisa
  ("editado por el usuario, se omite"). `--force` lo reemplaza igual.
- Antes de escribir copia lo reemplazado a `.harness/backup/<fecha>/`.
- Es idempotente: una segunda corrida no cambia nada. Nunca hace `git push`
  (no corre git).

## Desarrollo del harness

Gate de este repo: `node --run test` (o `npm test`), con `node:test` y sin
dependencias. Las lecciones propias viven en `docs/harness/LESSONS.md`.

## Configuración `sdd` (`harness.config.json`)

Ver `templates/sdd/harness.config.json.example` (y
`templates/sdd/opencode.json.example` si usás OpenCode con roles). Si falta el archivo, se
aplican los valores por defecto de `harness/src/config.ts`.

| Campo | Descripción |
|---|---|
| `root` | Raíz del proyecto (relativa a `harness.config.json`). |
| `featuresFile` | Lista de features/estado (JSON). |
| `specsDir` | Directorio de specs por feature. |
| `progressDir` | Artefactos efímeros de sesión. |
| `knowledgeDir` | Conocimiento persistente + `unvalidated.md`. |
| `agentsDir` | Roles y KB por agente. |
| `init` | Comando del gate (ej. `{ "command": "node", "args": ["init.mjs"] }`). Vacío = deshabilitado. |
| `agents` | Nombres de roles. |
| `knowledgeFiles` | Archivo de conocimiento por categoría. |
| `agentKnowledgePattern` | Ruta de KB por agente (`agents/{agent}_kb.md`). |
| `contextManifests` | Por rol: archivos `core`, categorías `knowledge` y niveles de `docs` (default `["current", "domain"]`). |
| `projectDocs` | Docs del proyecto por autoridad: `current` (vigentes) > `domain` > `historical`. |

Para un rol nuevo: agregalo a `agents` y definí su entrada en
`contextManifests`.

### Autoridad de docs y conocimiento en `harness context`

- Los docs de `projectDocs` entran en el bundle en orden de autoridad, cada uno
  con su etiqueta (`VIGENTE`, `DOMINIO`). Los `historical` solo entran si el
  manifest del rol los pide, al final y marcados como no autoritativos.
- De cada capa `TRUSTED` entran solo las entradas `TRUSTED`; las
  `SUPERSEDED` se omiten. Un archivo de knowledge escrito a mano (sin entradas
  estructuradas) entra completo.
- Lo `UNVALIDATED` va aparte, bajo `⚠ UNVALIDATED — NO es regla autoritativa`.
- `harness learn supersede <id> --by <id-nuevo>` funciona sobre entradas
  `UNVALIDATED` y `TRUSTED` (incluidas las KB por agente) y conserva el
  preámbulo del archivo. Queda así:

```
<!-- knowledge-entry
id: GLOB-001
category: global
confidence: high
status: SUPERSEDED
source: docs/requisitos.md
created: 2026-01-10T12:00:00.000Z
validated: 2026-03-02T09:30:00.000Z supersededBy:GLOB-004
-->
## Regla vieja que ya no aplica
...
```
