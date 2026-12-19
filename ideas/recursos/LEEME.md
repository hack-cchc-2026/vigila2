# Hack 2026 CChC – Documentación tipo de proyectos (FICTICIA)

Paquete de documentos de ejemplo para que los equipos pilotéen soluciones (agentes, automatizaciones, analítica) sobre información con formato y magnitudes realistas de obras de edificación en Chile.

**Todos los nombres, direcciones, empresas y cifras son ficticios.** Los precios unitarios, plazos y supuestos comerciales están calibrados con referencias de mercado de 2026, pero no constituyen oferta ni sirven para construir.

## Proyectos

| | A · Edificio Mirador Los Aromos | B · Condominio Parque Los Boldos |
|---|---|---|
| Ubicación | Ñuñoa, RM | San Pedro de la Paz, Biobío |
| Tipología | 14 pisos + 2 subterráneos | 3 pisos, sin subterráneo |
| Estructura | Muros y losas de hormigón armado | Muros y losas de hormigón armado |
| Departamentos | 108 | 12 |
| Superficie construida | 11.288 m² | 945 m² |
| Presupuesto (IVA incl.) | ≈ 278.000 UF | ≈ 26.000 UF |
| Plazo de obra | ≈ 19 meses | ≈ 9 meses |

## Archivos por proyecto

1. `01_Presupuesto_*.xlsx` – Resumen, itemizado por partidas, cubicaciones con fórmulas, APU y parámetros. Si cambias un parámetro, se recalcula todo.
2. `02_Carta_Gantt_*.xlsx` – Programa con predecesoras (FC + desfase), feriados, ruta crítica, avance real con atrasos a la fecha de corte y curva S. El `.xml` se importa en MS Project.
3. `03_Evaluacion_Inmobiliaria_*.xlsx` – Supuestos, cabida y tabla de ventas, flujo de caja mensual (IVA, crédito de construcción), VAN y TIR. Incluye palancas de escenario.
4. `04_Ficha_y_Memorias_*.docx/.pdf` – Ficha del proyecto, especificaciones y memorias de estructura, instalaciones sanitarias y eléctricas, hitos y resumen económico.
5. `planos/` – Archivos DXF (unidades en metros, con capas por especialidad) y PDF: ARQ (planta tipo, subterráneo y corte), EST, SAN y ELE (planta y unilineal).

Los documentos son coherentes entre sí: las cantidades del presupuesto salen de las mediciones de los planos, el costo se carga a las actividades del Gantt y la curva S alimenta el flujo de la evaluación.

## Ideas de uso
- Agente que lee planos DXF y verifica cubicaciones del presupuesto.
- Control de avance: desvíos, SPI y reprogramación a partir del % real.
- Análisis de sensibilidad inmobiliaria o un asistente de comité de inversión.
- Chequeo normativo o de consistencia entre memorias, planos y presupuesto.
