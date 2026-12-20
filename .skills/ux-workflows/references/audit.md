# Auditoría de flujos · `apps/web` (foto al 20-dic-2026)

Es una lectura del código, no una prueba de uso. Antes de corregir algo, confirma que siga vigente. Cuando lo cierres, bórralo de esta lista.

## Prioridad alta (rompen el flujo o engañan)

| # | Brecha | Dónde | Corrección sugerida |
|---|---|---|---|
| 1 | La firma está deshabilitada en modo en vivo (`disabled={enVivo}`) | `app/SiteView.tsx` (`TarjetaFirma`) | Firmar contra `approvals` vía `case-management` |
| 2 | En vivo cae a la demo en silencio. `useObraEnVivo` no tiene `.catch` y hay varios `.catch(() => undefined)` | `shared/site-data.ts`, `SiteView.tsx` | Estado `offline` visible: «Mostrando demo» |
| 3 | WhatsApp responde con la demo cuando falla `reporting` | `integrations/whatsapp/WhatsAppPanel.tsx` | Indicar que la respuesta es local |

## Prioridad media (fricción o inconsistencia)

| # | Brecha | Dónde | Corrección sugerida |
|---|---|---|---|
| 4 | El dashboard cuenta lo que falta firmar, pero no deja firmar | `app/Dashboard.tsx` | Enlace directo al pendiente o firma en el lugar |
| 5 | `?step` (2D) y `?step3d` (3D) no se sincronizan con la URL | `app/Root.tsx`, `SiteView.tsx` | Un solo parámetro, escrito con `replaceState` |
| 6 | Las llamadas al backend no son uniformes: sin `Authorization` o con una URL relativa que solo sirve con el proxy de Vite | `inventory` | Un helper común con la URL base y los headers |

## Prioridad baja

| # | Brecha | Dónde |
|---|---|---|
| 7 | No hay interfaz de aviso de terreno (voz o foto → caso) | Falta en la web. Hoy entra por WhatsApp |
| 8 | Los atajos de teclado del 3D (←, → y Esc) no se ven en la pantalla | `app/site-map/SiteMap3D.tsx` |
| 9 | Hay componentes y hooks exportados sin uso (`QuestionCard`, `SignatureCard`, `useCase`…) | `modules/*` |

## Buenos ejemplos a copiar

- Los estados de `inventory/InventoryPanel.tsx`, con `aria-live`, `role="alert"`, reintento y vacío.
