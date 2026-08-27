#!/usr/bin/env bash
# init.sh — environment verification / init hook.
#
# The harness runs this before declaring a task `done` (and via `validate`).
# If it fails, the session must not advance.
#
# PERSONALIZE: add your build/test verification in sections 1 and 4.

set -u
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[0;33m'
NC='\033[0m'

ok()    { printf "${GREEN}[OK]${NC}    %s\n" "$1"; }
warn()  { printf "${YELLOW}[WARN]${NC}  %s\n" "$1"; }
fail()  { printf "${RED}[FAIL]${NC}  %s\n" "$1"; }

EXIT_CODE=0

echo "── 1. Toolchain ───────────────────────────────────"

# ============================================================
# PERSONALIZE: verify your project toolchain. Examples:
#
#   command -v node >/dev/null 2>&1 || { fail "node not installed"; exit 1; }
#   ok "node -> $(node --version)"
#
#   command -v cargo >/dev/null 2>&1 || { fail "cargo not installed"; exit 1; }
#   ok "cargo -> $(cargo --version)"
# ============================================================

warn "Section 1: add toolchain checks to init.sh"

echo ""
echo "── 2. Base harness files ──────────────────────────"

for f in AGENTS.md feature_list.json progress/current.md CHECKPOINTS.md; do
  if [ ! -f "$f" ]; then
    fail "Missing base file: $f"
    EXIT_CODE=1
  else
    ok "Exists $f"
  fi
done

echo ""
echo "── 3. Validate feature_list.json and specs ────────"

python3 -c "
import json, os, sys
try:
    data = json.load(open('feature_list.json'))
    valid = {'pending', 'spec_ready', 'in_progress', 'done', 'blocked'}
    in_progress = [f for f in data['features'] if f['status'] == 'in_progress']
    if len(in_progress) > 1:
        print(f'[FAIL]  {len(in_progress)} features in_progress (max 1)')
        sys.exit(1)
    requires_spec = {'spec_ready', 'in_progress', 'done'}
    spec_errors = []
    for f in data['features']:
        if f['status'] not in valid:
            print(f'[FAIL]  Invalid status in feature {f[\"id\"]}: {f[\"status\"]}')
            sys.exit(1)
        if f.get('sdd') and f['status'] in requires_spec:
            spec_dir = os.path.join('specs', f['name'])
            for fname in ('requirements.md', 'design.md', 'tasks.md'):
                if not os.path.isfile(os.path.join(spec_dir, fname)):
                    spec_errors.append(
                        f'feature {f[\"id\"]} ({f[\"name\"]}) in {f[\"status\"]} '
                        f'without {spec_dir}/{fname}'
                    )
    if spec_errors:
        for e in spec_errors:
            print(f'[FAIL]  {e}')
        sys.exit(1)
    print(f'[OK]    feature_list.json valid ({len(data[\"features\"])} features)')
    print(f'[OK]    Specs present for non-pending sdd features')
except SystemExit:
    raise
except Exception as e:
    print(f'[FAIL]  feature_list.json or specs invalid: {e}')
    sys.exit(1)
"

if [ $? -ne 0 ]; then EXIT_CODE=1; fi

echo ""
echo "── 4. Tests ───────────────────────────────────────"

# ============================================================
# PERSONALIZE: run your test command. Examples:
#
#   if npm test 2>&1; then ok "All tests pass"; else fail "Broken tests"; EXIT_CODE=1; fi
#   if pnpm test 2>&1; then ok "All tests pass"; else fail "Broken tests"; EXIT_CODE=1; fi
#   if cargo test 2>&1; then ok "All tests pass"; else fail "Broken tests"; EXIT_CODE=1; fi
#   if go test ./... 2>&1; then ok "All tests pass"; else fail "Broken tests"; EXIT_CODE=1; fi
#   if python3 -m pytest 2>&1; then ok "All tests pass"; else fail "Broken tests"; EXIT_CODE=1; fi
# ============================================================

if [ -d "tests" ] || [ -d "test" ] || [ -d "spec" ] || [ -d "__tests__" ]; then
  warn "Section 4: add your test command to init.sh"
else
  warn "No test directory found (tests/, test/, spec/, __tests__/)"
fi

echo ""
echo "── 5. Summary ─────────────────────────────────────"

if [ $EXIT_CODE -eq 0 ]; then
  ok "Environment ready. You can start working."
else
  fail "Environment NOT ready. Resolve errors before advancing."
fi

exit $EXIT_CODE
