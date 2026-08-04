# Harness Personal

Mi arnés personal de **Harness Engineering**. Lo uso como plantilla base para
cualquier proyecto nuevo — personal, universidad, o cualquier cosa que necesite.

## Por qué existe este repo

Porque este arnés no es solo un template más. Es la base sobre la que trabajo
con IA de forma seria. Si lo borro, lo pierdo. Si quiero acceder desde otra
computadora, no puedo. Si evoluciona, quiero ver cómo cambió.

**Este repo resuelve eso:**

- **Backup seguro.** Si borro la carpeta o se me daña el disco, está aquí.
- **Accesible desde cualquier lado.** Otra computadora, otro país, otro browser.
- **Historial de cambios.** Si mejoro el arnés, el commit history me dice
  qué cambié, cuándo, y por qué.
- **Evolución visible.** Cada iteración del arnés queda versionada.

## Qué es esto

Una plantilla vacía de Harness Engineering que copio en cualquier proyecto
y me permite empezar a trabajar bajo la arquitectura de agentes de IA
de forma autónoma y verificable.

Funciona con **cualquier lenguaje y framework**: Python, JavaScript/TypeScript,
Rust, Go, Java, C#, lo que sea.

## Cómo lo uso

1. Copio `harness-template/` en la raíz de mi proyecto nuevo.
2. Personalizo los archivos con `{{LLENA_AQUI}}` (architecture, conventions, etc.).
3. Copio la config de mi herramienta de IA de `examples/` a la raíz.
4. `./init.sh` → empiezo a trabajar.

## Estructura

```
harness-template/
├── AGENTS.md              # Punto de entrada universal
├── CHECKPOINTS.md         # Criterios de "estado final correcto"
├── feature_list.json      # Lista de tareas (1 feature de ejemplo)
├── init.sh                # Verificación del entorno
├── agents/                # 4 agentes: leader, spec_author, implementer, reviewer
├── docs/                  # architecture, conventions, specs (SDD), verification
├── examples/              # Configs para Claude, Cursor, opencode, Copilot
├── progress/              # current.md + history.md
├── specs/                 # Specs por feature (se llena con el tiempo)
├── src/                   # Código (vacío, se llena por proyecto)
└── tests/                 # Tests (vacío, se llena por proyecto)
```

## Reglas del arnés

1. Una sola feature a la vez.
2. No declarar `done` sin tests verdes.
3. No saltar la fase de spec (SDD).
4. No saltar la puerta de aprobación humana.
5. Documentar mientras se trabaja, no al final.
6. Dejar el repositorio limpio al cerrar.
