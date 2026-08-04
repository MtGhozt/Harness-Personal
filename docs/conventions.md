# Convenciones de codigo

> Homogeneidad extrema. La IA predice mejor cuando el repositorio se parece
> a si mismo en todas partes.

<!-- PERSONALIZA: Adapta estas convenciones a tu lenguaje y framework. -->
<!-- Los ejemplos de abajo son genericos. Borra lo que no aplique. -->

## Estilo general

- **Formato:** Sigue el formatter/linter de tu proyecto (Prettier, Black,
  rustfmt, gofmt, etc.). Si no hay uno, define reglas explicitas aqui.
- **Indentacion:** Consistente en todo el proyecto (2 espacios, 4 espacios, tabs).
- **Lineas:** Maximo 100-120 caracteres por linea.
- **Encoding:** UTF-8 en todos los archivos.

## Nomenclatura

| Tipo                    | Convencion         | Ejemplo                |
|-------------------------|--------------------|------------------------|
| Archivos/directorios    | Definir aqui       |                        |
| Clases/Types            | Definir aqui       |                        |
| Funciones/metodos       | Definir aqui       |                        |
| Variables               | Definir aqui       |                        |
| Constantes              | Definir aqui       |                        |
| Privadas/internas       | Definir aqui       |                        |

## Estructura de archivos

<!-- PERSONALIZA: Define como se organizan los archivos en tu proyecto. -->
<!-- Ejemplo para JavaScript/TypeScript: -->

Cada archivo debe:
- Tener un solo export por archivo (componente, funcion, tipo).
- Importar dependencias en orden: externas primero, luego locales.
- No tener side effects al ser importado.

## Tests

- Un archivo de test por modulo: `tests/test_<modulo>.ext` o `src/__tests__/<modulo>.test.ext`.
- Cada test debe ser independiente (no dependa de orden ni estado de otros tests).
- Usa datos de prueba realistas pero minimos.
- Nombres descriptivos: que se testea + que resultado se espera.

## Manejo de errores

<!-- PERSONALIZA: Define como se manejan los errores en tu proyecto. -->
<!-- Ejemplo: -->

- Errores de dominio: tipos custom con mensaje descriptivo.
- Errores de infraestructura: retry + fallback o propagacion controlada.
- Nunca tragar errores silenciosamente.

## Comentarios

Por defecto **no** se escriben. Solo se permiten cuando explican un *por que*
no obvio (workaround documentado, invariante sutil, decision contraintuitiva).
Los nombres deben hacer el resto.
