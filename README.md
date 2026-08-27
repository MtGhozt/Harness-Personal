# SDD Harness — framework agnóstico

Un **control-plane determinista** para Spec-Driven Development (SDD) y una
**capa de conocimiento persistente y consciente de confianza**, extraído como
framework reutilizable. No asume ningún proyecto concreto: todo el layout se
resuelve desde un único `harness.config.json`.

## Capacidades

- **Máquina de estados SDD** determinista y con guardas:
  `pending → spec_ready → in_progress → done` (+ `blocked`).
- Comandos: `status`, `next`, `promote` (con guardas), `approve`
  (puerta humana), `validate`, `tasks`, `review`, `context`.
- **Conocimiento persistente** con ciclo de confianza:
  `descubierto → UNVALIDATED → revisado → TRUSTED`.
- `learn` (crear, `validate`, `promote`, `supersede`, `list`, `query`).
- Memoria de fallos, conocimiento por agente y por tarea.
- Entradas Markdown estructuradas con **procedencia**.
- Generación de contexto filtrado por agente; lo `UNVALIDATED` siempre se
  etiqueta claramente como no autoritativo.
- **Cero dependencias en runtime** (solo Node built-ins, TypeScript strip-types).

## Requisitos

- Node.js >= 22.6 (soporte de `--experimental-strip-types`).

## Uso rápido

```bash
# Desde la raíz de tu proyecto (donde esté harness.config.json):
node --experimental-strip-types <ruta>/sdd-harness/harness/run.ts status

# O usa los launchers multiplataforma:
./sdd-harness/bin/harness status          # sh
sdd-harness\bin\harness.cmd status        # Windows
```

## Adoptar en un proyecto nuevo

1. Copia `templates/` a la raíz de tu proyecto.
2. Renombra `harness.config.json.example` → `harness.config.json` y ajústalo.
3. Edita `feature_list.json`, `AGENTS.md`, `CHECKPOINTS.md`, `init.sh` y las
   plantillas de `specs/_template` según tu proyecto.
4. (Opcional) Crea `knowledge/*.md` vacíos usando las cabeceras de plantilla.

El harness **no requiere** `harness.config.json`: si falta, aplica un conjunto
de convenciones genéricas (ver valores por defecto en `harness/src/config.ts`).
Sin embargo, lo recomendado es declarar explícitamente la configuración para
que el layout sea evidente y versionable.

## Configuración (`harness.config.json`)

Ver `templates/harness.config.json.example` para la estructura completa.
Campos clave:

| Campo | Descripción |
|---|---|
| `root` | Raíz del proyecto (relativa a `harness.config.json`). |
| `featuresFile` | Lista de features/estado (JSON). |
| `specsDir` | Directorio de specs por feature. |
| `progressDir` | Artefactos efímeros de sesión. |
| `knowledgeDir` | Conocimiento persistente confiable + `unvalidated.md`. |
| `agentsDir` | Definiciones de rol y KB por agente. |
| `init` | Comando de verificación (ej. `{ "command": "bash", "args": ["init.sh"] }`). Vacío = deshabilitado. |
| `agents` | Nombres de roles. |
| `knowledgeFiles` | Archivos de conocimiento por categoría. |
| `agentKnowledgePattern` | Plantilla de ruta de KB por agente (`agents/{agent}_kb.md`). |
| `contextManifests` | Por rol: archivos `core` + categorías `knowledge` a surfacer. |

## Extensiones

Para añadir un nuevo rol de agente: agrégalo a `agents` y define su entrada en
`contextManifests`. Para nuevas categorías de conocimiento genéricas, extiende
`knowledgeFiles` y el tipo `Category` (en `config.ts`) — aunque `agent`/`task`
ya cubren lo específico-por-rol y lo efímero-por-tarea.
