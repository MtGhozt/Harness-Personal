## Reglas duras

- Archivos de texto en UTF-8 sin BOM y LF. Nunca escribas archivos con PowerShell `Set-Content`,
  `Out-File`, `Add-Content`, `>` ni `>>` (escriben UTF-16 o meten BOM). Usá las herramientas del
  editor o un script Node (`writeFileSync(ruta, texto, "utf8")`). Detalle en las convenciones.
- PowerShell: nada de `&&` ni `||` (usá `;` o líneas separadas), nada de heredocs de bash
  (`<<EOF`), y cuidado con `$` dentro de comillas dobles: se interpola. Para texto literal,
  comillas simples.
- Git: commits locales primero, chicos, uno por paso, con el estilo de `git log`. Push solo
  cuando se pide explícitamente. `git add` solo de los archivos que editaste: nada de
  `git add -A`, `git add .` ni formateo global del repo. Nunca `--force` ni reescribir historia.
- No afirmes que algo visual (UI, layout, audio) funciona si no lo viste: reportalo como
  "no verificado a ojo".
- Si falta información o la decisión es del usuario, preguntá antes de implementar.
- Código con licencias incompatibles (AGPL, PolyForm Noncommercial, etc.): copiá ideas, nunca
  código.
- **Anti-bucle:** si el mismo fallo del gate o el mismo bug sobrevive a dos intentos con el mismo
  enfoque, PARÁ. En el reporte: qué intentaste, qué falló y tu mejor hipótesis; después preguntá.
  No pruebes un tercer enfoque en silencio.
- No releas archivos grandes que ya leíste en este chat: reutilizá lo que ya tenés.

## Secretos (deny-list)

No leas, no imprimas y no commitees: `~/.ssh/`, `.env` y `.env.*`, `*.pem`, `*.key`, `*.p12`,
`*.jks`, tokens o credenciales (`credentials*.json`, `auth.json`, almacenes de contraseñas del
navegador o del sistema). Si un paso los necesita, pedí que el usuario lo haga.

## Lecciones

- Errores de flujo del agente → `docs/harness/LESSONS.md`.
- Bugs visibles del producto → `docs/harness/ERRORS.md` (opcional en lite). Si el síntoma
  coincide, empezá por ese fix.

Cada entrada, la más nueva al final, con este formato fijo:

```
## AAAA-MM-DD — título corto
Síntoma: qué se vio.
Causa: por qué pasó.
Fix: qué cambió (commit).
Guarda: el test o la regla que lo mantiene arreglado.
```

Solo errores reales. No copies lecciones ni bugs de otros proyectos.

## Presupuesto de tokens

1. **Lecturas estrechas.** Buscá con `rg -n` y leé solo el rango de líneas que necesitás. No leas
   enteros archivos de más de ~300 líneas. No releas un archivo que acabás de editar.
2. **Orden de herramientas.** Primero las ediciones; compilá y probá en una llamada posterior,
   nunca en la misma tanda que los writes.
3. **Comandos quietos.** Iterá con el chequeo más barato. Gate completo: una vez por paso al
   final, más una después de un intento de arreglo; modo quieto (`-q`, `--silent`, reporter
   `dot`). Ante una falla, mirá solo el primer error.
4. **Al delegar:** un subagente por paso, con modelo pineado (`.cursor/agents/*-step` para trabajo
   mecánico o medio, `*-hard` para lo difícil), en serie, nunca dos escritores sobre los mismos
   archivos. Brief = texto del paso + pistas de archivos + gate. Reporte de vuelta ≤10 líneas:
   qué cambió, archivos, hash del commit, resultado del gate, lo no verificado, bloqueos. Sin
   diffs ni logs pegados.
5. **Sin trabajo extra.** Ni tests que nadie pidió ni pasadas de "re-verificar": si el gate pasó y
   `git commit` salió 0, seguí.
6. **Chats cortos.** No metas 10+ pasos en un mismo chat: partí en chats de 2–3 pasos ("hacé los
   pasos X–Y de <plan>, leé AGENTS.md primero").
7. **Reporte final:** una línea por paso (hash + una frase), lo no verificado y lo pendiente.
