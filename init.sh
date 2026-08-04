#!/usr/bin/env bash
# init.sh — Verificación e inicialización del entorno
#
# Este script lo ejecuta el agente al COMENZAR una sesión y antes de
# declarar cualquier tarea como `done`. Si falla, la sesión no debe avanzar.
#
# Salida esperada: códigos de salida claros y bloques marcados con [OK]/[FAIL].
#
# PERSONALIZA: Añade la verificación de tu entorno de build/test en la
# sección 3 (Ejemplo: npm test, cargo test, go test, make test, etc.)

set -u
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[0;33m'
NC='\033[0m'

ok()    { printf "${GREEN}[OK]${NC}    %s\n" "$1"; }
warn()  { printf "${YELLOW}[WARN]${NC}  %s\n" "$1"; }
fail()  { printf "${RED}[FAIL]${NC}  %s\n" "$1"; }

EXIT_CODE=0

echo "── 1. Verificando entorno ─────────────────────────────"

# ============================================================
# PERSONALIZA: Verifica que las herramientas de tu proyecto
# estén instaladas. Ejemplos:
#
#   # Node.js
#   command -v node >/dev/null 2>&1 || { fail "node no está instalado"; exit 1; }
#   ok "node -> $(node --version)"
#
#   # Rust
#   command -v cargo >/dev/null 2>&1 || { fail "cargo no está instalado"; exit 1; }
#   ok "cargo -> $(cargo --version)"
#
#   # Go
#   command -v go >/dev/null 2>&1 || { fail "go no está instalado"; exit 1; }
#   ok "go -> $(go version)"
# ============================================================

warn "Sección 1: Añade verificación de herramientas en init.sh"

echo ""
echo "── 2. Verificando archivos base del arnés ──────────────"

for f in AGENTS.md feature_list.json progress/current.md docs/architecture.md docs/conventions.md docs/verification.md CHECKPOINTS.md; do
  if [ ! -f "$f" ]; then
    fail "Falta archivo base: $f"
    EXIT_CODE=1
  else
    ok "Existe $f"
  fi
done

echo ""
echo "── 3. Validando feature_list.json y specs ─────────────"

python3 -c "
import json, os, sys
try:
    data = json.load(open('feature_list.json'))
    valid = {'pending', 'spec_ready', 'in_progress', 'done', 'blocked'}
    in_progress = [f for f in data['features'] if f['status'] == 'in_progress']
    if len(in_progress) > 1:
        print(f'[FAIL]  Hay {len(in_progress)} features en in_progress (maximo 1)')
        sys.exit(1)
    requires_spec = {'spec_ready', 'in_progress', 'done'}
    spec_errors = []
    for f in data['features']:
        if f['status'] not in valid:
            print(f'[FAIL]  Estado invalido en feature {f[\"id\"]}: {f[\"status\"]}')
            sys.exit(1)
        if f.get('sdd') and f['status'] in requires_spec:
            spec_dir = os.path.join('specs', f['name'])
            for fname in ('requirements.md', 'design.md', 'tasks.md'):
                if not os.path.isfile(os.path.join(spec_dir, fname)):
                    spec_errors.append(
                        f'feature {f[\"id\"]} ({f[\"name\"]}) en {f[\"status\"]} '
                        f'sin {spec_dir}/{fname}'
                    )
    if spec_errors:
        for e in spec_errors:
            print(f'[FAIL]  {e}')
        sys.exit(1)
    print(f'[OK]    feature_list.json valido ({len(data[\"features\"])} features)')
    print(f'[OK]    Specs presentes para features sdd con estado no-pending')
except SystemExit:
    raise
except Exception as e:
    print(f'[FAIL]  feature_list.json o specs invalidos: {e}')
    sys.exit(1)
"

if [ $? -ne 0 ]; then EXIT_CODE=1; fi

echo ""
echo "── 4. Ejecutando tests ─────────────────────────────────"

# ============================================================
# PERSONALIZA: Añade aquí el comando para ejecutar tus tests.
# Ejemplos:
#
#   # Node.js (npm)
#   if npm test 2>&1; then ok "Todos los tests pasan"; else fail "Hay tests rotos"; EXIT_CODE=1; fi
#
#   # Node.js (pnpm)
#   if pnpm test 2>&1; then ok "Todos los tests pasan"; else fail "Hay tests rotos"; EXIT_CODE=1; fi
#
#   # Rust
#   if cargo test 2>&1; then ok "Todos los tests pasan"; else fail "Hay tests rotos"; EXIT_CODE=1; fi
#
#   # Go
#   if go test ./... 2>&1; then ok "Todos los tests pasan"; else fail "Hay tests rotos"; EXIT_CODE=1; fi
#
#   # Make (Makefile con target test)
#   if make test 2>&1; then ok "Todos los tests pasan"; else fail "Hay tests rotos"; EXIT_CODE=1; fi
#
#   # Python
#   if python3 -m pytest 2>&1; then ok "Todos los tests pasan"; else fail "Hay tests rotos"; EXIT_CODE=1; fi
# ============================================================

if [ -d "tests" ] || [ -d "test" ] || [ -d "spec" ] || [ -d "__tests__" ]; then
  warn "Seccion 4: Añade tu comando de tests en init.sh"
else
  warn "No se encontró directorio de tests (tests/, test/, spec/, __tests__/)"
fi

echo ""
echo "── 5. Resumen ──────────────────────────────────────────"

if [ $EXIT_CODE -eq 0 ]; then
  ok "Entorno listo. Puedes empezar a trabajar."
else
  fail "Entorno NO está listo. Resuelve los errores antes de avanzar."
fi

exit $EXIT_CODE
