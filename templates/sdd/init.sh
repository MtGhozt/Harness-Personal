#!/usr/bin/env bash
# init.sh — wrapper para quien prefiera `bash init.sh`. El gate real es init.mjs
# (solo necesita Node); personalizalo ahí.
set -u
exec node "$(dirname "$0")/init.mjs" "$@"
