# Instrucciones para Copilot — {{PROJECT_NAME}}

Las reglas de este repo viven en `AGENTS.md`. Leelo antes de cualquier cambio y después
`docs/harness/LESSONS.md`.

## Git: permitido

- `git status`, `git diff`, `git log`, `git show` para leer.
- `git add <archivos que editaste>`.
- `git commit` local, chico, con el estilo del historial.

## Git: prohibido (salvo pedido explícito)

- `git push` a cualquier remoto.
- `git pull`, `git fetch`, `git merge`, `git rebase`, `git cherry-pick`.
- `git reset`, `git clean`, `git restore` sobre cambios ajenos, `git stash pop` / `drop`.
- `git checkout` o `git switch` a otra rama, `git branch -D`, `git tag`.
- `--force`, `--amend` sobre commits ya existentes, cualquier reescritura de historia.
- `git add -A`, `git add .` y formatear todo el repo.
- Tocar `git config`.

Si ves conflictos, marcadores `<<<<<<<` o un rebase/merge en curso: detenete y avisá. No intentes
resolverlos.

## Antes de terminar

Corré el gate de la sección "Gate" de `AGENTS.md`.
