# Auditoría de flujos · `apps/web` (foto al 20-dic-2026)

Es una lectura del código, no una prueba de uso. Antes de corregir algo, confirma que siga vigente. Cuando lo cierres, bórralo de esta lista.

## Prioridad alta (rompen el flujo o engañan)

| # | Brecha | Dónde | Corrección sugerida |
|---|---|---|---|
| 1 | La firma está deshabilitada en modo en vivo (`disabled={enVivo}`) | `app/SiteView.tsx` (`TarjetaFirma`) | Firmar contra `approvals` vía `case-management` |
| 2 | En vivo cae a la demo en silencio. `useObraEnVivo` no tiene `.catch` y hay varios `.catch(() => undefined)` | `shared/site-data.ts`, `SiteView.tsx` | Estado `offline` visible: «Mostrando demo» |
| 3 | «Confirmar recepción» no guarda nada, y si falla la lectura se muestra una guía falsa | `document-processing/components/DocumentScanner.tsx` | Guardar o rotular «demo, no guardado». Estado `error` con reintento |
| 4 | WhatsApp responde con la demo cuando falla `reporting` | `integrations/whatsapp/WhatsAppPanel.tsx` | Indicar que la respuesta es local |

## Prioridad media (fricción o inconsistencia)

| # | Brecha | Dónde | Corrección sugerida |
|---|---|---|---|
| 5 | El dashboard cuenta lo que falta firmar, pero no deja firmar | `app/Dashboard.tsx` | Enlace directo al pendiente o firma en el lugar |
| 6 | Hay cuatro modales distintos, sin cierre con Esc ni foco atrapado | `DocumentScanner`, `CameraYolo`, `CameraView` | Un solo `<dialog>` compartido |
| 7 | Las llamadas al backend no son uniformes: sin `Authorization` o con una URL relativa que solo sirve con el proxy de Vite | `document-processing`, `inventory` | Un helper común con la URL base y los headers |
| 8 | `?step` (2D) y `?step3d` (3D) no se sincronizan con la URL | `app/Root.tsx`, `SiteView.tsx` | Un solo parámetro, escrito con `replaceState` |
| 9 | Si falla `comprimir`, el escáner queda en silencio | `DocumentScanner.tsx` | Atrapar el error y pasar a la fase `error` |

## Prioridad baja

| # | Brecha | Dónde |
|---|---|---|
| 10 | No hay interfaz de aviso de terreno (voz o foto → caso) | Falta en la web. Hoy entra por WhatsApp |
| 11 | Los atajos de teclado del 3D (←, → y Esc) no se ven en la pantalla | `site-monitoring/map-3d/SiteMap3D.tsx` |
| 12 | Hay componentes y hooks exportados sin uso (`QuestionCard`, `SignatureCard`, `useCase`, `useScan`…) | `modules/*` |

## Buenos ejemplos a copiar

- La máquina de fases de `integrations/camera-network/Sender.tsx`, con `apagada`, `permiso`, `cargando`, `transmitiendo` y `error`.
- Los estados de `inventory/InventoryPanel.tsx`, con `aria-live`, `role="alert"`, reintento y vacío.
