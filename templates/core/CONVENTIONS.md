# Convenciones — {{PROJECT_NAME}}

> Homogeneidad extrema: el agente predice mejor cuando el repo se parece a sí mismo en todos lados.
> Lo de afuera del bloque `harness:core` es del proyecto: adaptalo y borrá lo que no aplique.

## Estilo

<!-- TODO: formateador/linter del proyecto, indentación, largo de línea. -->

## Nombres

| Tipo | Convención | Ejemplo |
|---|---|---|
| Archivos / carpetas | TODO | |
| Tipos / clases | TODO | |
| Funciones | TODO | |
| Constantes | TODO | |

## Errores

<!-- TODO: cómo se modelan y propagan. Nunca tragarse errores en silencio. -->

## Comentarios

Por defecto no. Solo para un *por qué* no obvio (workaround documentado, invariante sutil,
decisión contraintuitiva). Los nombres hacen el resto.

<!-- harness:core:begin -->
<!-- Bloque gestionado por `harness sync --core-only`. Si lo editás, sync lo respeta y no lo pisa. -->
## Encoding y fin de línea

- Todo archivo de texto: UTF-8 sin BOM, LF. El repo lleva `.gitattributes` con
  `* text=auto eol=lf` para que `core.autocrlf=true` no meta CRLF en el árbol de trabajo, y
  `.editorconfig` con `end_of_line = lf`: sin él, en Windows el editor (y las herramientas de
  escritura de los agentes) pueden guardar CRLF aunque el commit quede en LF.
- Escribí archivos con las herramientas del editor o con Node: `writeFileSync(ruta, texto, "utf8")`
  no agrega BOM.
- Nunca en Windows PowerShell 5.1: `Set-Content`, `Out-File`, `Add-Content`, `>`, `>>`. Escriben
  UTF-16 LE o agregan BOM y rompen builds y acentos.
- `harness doctor .` reporta BOM y CRLF en los archivos del harness.

## PowerShell

- Sin `&&` ni `||` (Windows PowerShell 5.1 no los tiene): `;`, líneas separadas o
  `if ($?) { ... }`.
- Sin heredocs de bash (`<<EOF`). Commit multilínea: varios `-m "..."`, o un here-string literal
  `@'...'@` con el cierre `'@` al inicio de la línea.
- `$` dentro de comillas dobles se interpola (`"$var"`, `"$&"`, `"$_"`). Las comillas dobles
  también comen backticks y `${...}`: usá comillas simples para texto literal y para las regex
  de `-replace`, o las herramientas del editor. Mejor todavía: no parchees archivos con
  `-replace`; usá el editor.
- `[void](Funcion ...)` descarta toda la salida (stdout y el valor de retorno). Si ese resultado
  importa, usá `Write-Host` o asigná a una variable.
- Rutas con espacios siempre entre comillas. No asumas `bash` ni `python3`: Node sí está.

## Git

- `git add <rutas que editaste>`. Nunca `git add -A`, `git add .` ni un formateo global dentro de
  un commit de feature.
- Commits chicos, uno por paso, con el estilo del historial. Push solo con pedido explícito.
- Antes de commitear: `git status --short` y `git diff --stat` para ver que solo entra lo tuyo.
- Después de crear archivos nuevos: `git status --untracked-files=all` y, si falta algo,
  `git check-ignore -v <ruta>`. Una regla de `.gitignore` puede esconder una carpeta de código.
<!-- harness:core:end -->
