> **Histórico.** Este archivo se conserva como antecedente. La arquitectura vigente está en [`REMATCH.md`](../../../REMATCH.md) y [`ideas/index.md`](../../index.md).

# Modelo 3D de Mirador Los Aromos
Rama: `idea/modelo-mirador-los-aromos` · Riesgo: pedir aclaración antes de ampliar alcance o ante incertidumbre que afecte precisión, costo o uso seguro. Validación prevista: Blender/GLB y comprobaciones geométricas; TypeScript/Vite/navegador para el visor.

## Specs

- **S1 — Alcance y base:** modelar únicamente la Obra A (Mirador Los Aromos), apoyándose en los planos disponibles en `ideas/recursos`; permitir ubicar una incidencia por piso y sector en el visor existente. La Obra B queda fuera.
- **S2 — Exportación:** exportar desde Blender como glTF Binary `.glb`, con geometría organizada/referenciable por piso y sector para el uso previsto.
- **S3 — Visor y optimización:** integrar el modelo en el visor Three.js existente y hacer accesible la ubicación de incidencias por piso y sector; mantener el modelo optimizado para el visor y verificar rendimiento de forma proporcional.
- **S4 — Construcción por etapas y cortes:** permitir ver en Three.js la construcción completa y la construcción según etapas del Gantt, además de consultar cortes interactivos; conservar la ubicación de incidencias por piso y sector. Tomar ARQ-03 como referencia para los cortes; incluir cortes horizontales y verticales si resulta práctico. La relación con el Gantt debe conservar la procedencia del plan y no inventar estados de avance o finalización.
- **S5 — Contexto ficticio del sitio:** dado que la dirección es ficticia, representar el entorno como ficticio, dentro del mapa Three.js de Mirador Los Aromos y sin georreferenciación real. Incluir un contexto local ligero y visiblemente ficticio (perímetro, camino, acceso, acopio y bodega; otros elementos simples si aportan), legible desde arriba y al orbitar; diferenciarlo de la torre derivada de planos y de los datos reales de entrada. Mantener los vínculos de piso, etapa e incidencia.

## Tasks

- [ ] **T1 — Modelo y GLB** (S1, S2, S3, S4): interpretar planos y referencias de la Obra A, modelar en Blender y organizar geometría identificable por nivel/tipo; documentar la procedencia de la correspondencia con el plan Gantt, sin atribuir avances o finalizaciones no respaldados. Exportar GLB y comprobar integridad, ubicación y rendimiento del recurso. **Worker:** pendiente de asignación. **Estado:** en progreso. **Commit:** pendiente.
- [ ] **T2 — Integración y demo** (S3, S4, S5): integrar el GLB en el visor existente; permitir ver la construcción completa y según etapa planificada y consultar cortes interactivos de ARQ-03 (horizontales y verticales si resulta práctico); añadir un contexto local ligero y visiblemente ficticio (perímetro, camino, acceso, acopio y bodega, con elementos simples adicionales si aportan), legible desde arriba y al orbitar, diferenciado de la torre derivada de planos y de los datos reales de entrada, sin georreferenciación real; conservar los vínculos de piso y etapa, y la demo de incidencia ubicable por piso y sector. Validar experiencia y build final. **Worker:** pendiente de asignación. **Estado:** pendiente. **Commit:** pendiente.

## Log

- **L1 — Solicitud original (verbatim):** «Ahora, primero deberíamos, cuando se exporte.. usar esto: Cómo exportarlo desde Blender
1. File → Export.
2. Selecciona glTF 2.0 (.glb/.gltf).
3. En Format, selecciona glTF Binary (.glb).
4. Exporta el modelo.

luego mira.. en ideas/recursos hay 2 directorios con carpetas.. la idea es hacer un modelo 3d de eso para poder anañizar la obra.. usaremso blender para el modelado, y trheejss para accesibilizarlo.. la idea es que dentro de todo sea optimo».
- **L2 — Decisión de alcance:** «Implementar solo Mirador Los Aromos (recomendado)» / «Modelar la Obra A desde sus planos, exportar su GLB y comprobar que se pueda ubicar una incidencia por piso y sector en el visor existente.»
- **L3 — Supuestos y límites:** se usarán las referencias/plano DXF en metros y la sección disponible como base; el Gantt y la base de datos son contexto de obra, no geometría que deba convertirse en malla. No se modela la Obra B. Se prevén dos cortes revisables (modelo/exportación e integración/demo); ajuste de alcance si las referencias no bastan para ubicar pisos o sectores. Estado de Engram: pendiente de confirmar disponibilidad; no se presupone memoria persistente.
- **L4 — Corrección del usuario (verbatim):** «mira la idea es que dentro del three js se pueda ver tambien los cortes.. además de toda la constru.. según etapas.. ade´mas de ver los cortes...»
- **L5 — Solicitud de entorno ficticio (verbatim):** «Ya que la dirección es ficticia.. generemos un entorno ficticio.»
