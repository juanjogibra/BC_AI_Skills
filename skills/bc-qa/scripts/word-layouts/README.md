# Herramientas para diseños Word de BC (Python 3 + lxml)

Diagnóstico y corrección de diseños Word exportados de la 9660, sin abrir Word.

| Script | Uso |
|---|---|
| `chkbind.py <docx> [regex]` | Valida cada `w:dataBinding` contra la parte `NavWordReportXmlPart`: OK / NS (namespace distinto) / STORE (storeItemID distinto, no impide imprimir) / NOPATH (la ruta no existe en la parte). Muestra la cadena de repeaters que contiene cada control. |
| `rows.py <docx> <regex>` | Filas de tabla con el campo enlazado de cada celda: sirve para ver parejas etiqueta-valor cruzadas en totales. |
| `findtxt.py <docx> <regex>` | Párrafos cuyo texto coincide y si tienen control enlazado: detecta nombres de campo escritos como texto plano. |
| `parts.py <docx>` | Partes customXml (namespace, itemID) y storeItemIDs usados. |
| `bindfix.py <src> <dst> <cfg.json>` | `wrap` (texto plano → control enlazado), `rebind` (control → otro campo del mismo nivel), `text` (sustituir literal). |
| `fix2.py <src> <dst> <cfg.json>` | `rebind_row` (solo en filas con esos enlaces), `rebind_outside` (solo controles fuera de repeater), `repeat_row` (convertir una fila en repeater de un dataitem), `part` (añadir nodos a la parte NAV). |

Los controles nuevos usan el namespace e itemID reales de la parte NAV del documento. En cuadros de texto cada cambio sale 2 veces (Choice + Fallback): es normal.
Verificar siempre con un PDF real del informe, no con «Validar diseño».
