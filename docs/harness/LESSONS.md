# Lecciones — Harness-Personal

Una entrada por error que costó tiempo. La más nueva al final. Formato fijo:

```
## AAAA-MM-DD — título corto
Síntoma: qué se vio.
Causa: por qué pasó.
Fix: qué cambió (commit).
Guarda: el test o la regla que lo mantiene arreglado.
```

## 2026-11-30 — El launcher sh nunca arrancaba
Síntoma: `bin/harness status` fallaba siempre con "Cannot find module .../bin/harness/run.ts".
Causa: el fix de cwd de 8093a20 resolvía `run.ts` junto al script (`$HERE/harness/run.ts`) en vez
de un nivel arriba; nadie lo corrió desde sh.
Fix: `$HERE/../harness/run.ts` y nuevo `bin/harness.ps1` (46110d9).
Guarda: `harness/test/launchers.test.ts` corre cada launcher desde un cwd temporal y chequea el
exit code.

## 2026-11-30 — Árbol de trabajo en CRLF aunque los commits estaban en LF
Síntoma: un chequeo de bytes encontró CR en 67 de 68 archivos versionados, incluidos los recién
escritos; `git ls-files --eol` mostraba `i/lf w/crlf`.
Causa: `core.autocrlf=true` y sin `.gitattributes` ni `.editorconfig`: la herramienta de
escritura del editor guardaba CRLF en Windows y git lo normalizaba recién al commitear.
Fix: `.gitattributes` (`eol=lf`) + `.editorconfig` (`end_of_line = lf`) en el repo y como seeds
del core; el árbol se normalizó con un script Node (commit "chore: enforce LF ...").
Guarda: `harness doctor` marca CRLF/BOM y avisa si faltan `.gitattributes` o `.editorconfig`.
