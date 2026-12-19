# Modelo Obra A · Mirador Los Aromos

Regenerar desde la raíz del repositorio (Windows):

```powershell
& 'C:/Program Files/Blender Foundation/Blender 5.3/blender.exe' --background --factory-startup --python apps/web/scripts/mirador-los-aromos/modelo.py
node apps/web/scripts/mirador-los-aromos/aceptacion.cjs
& 'C:/Program Files/Blender Foundation/Blender 5.3/blender.exe' --background --factory-startup --python apps/web/scripts/mirador-los-aromos/gantt.py
& 'C:/Program Files/Blender Foundation/Blender 5.3/blender.exe' --background --factory-startup --python apps/web/scripts/mirador-los-aromos/verificar_blender.py
```

Entrada arquitectónica: DXF ARQ-01 planta tipo y ARQ-02 subterráneo. Se extruyen segmentos de A-MURO-HA, A-NUCLEO y A-TABIQUE; los trazos A-VENTANA/A-PUERTA no se convierten en muros portantes de piso a cielo. ARQ-01 delimita 34×18 m (coincide con `EJES_X/Y` en `apps/web/src/datos.ts`). ARQ-02 delimita 34×40 m en A-MURO-HA; su polilínea A-EJES `PROYECCIÓN TORRE` sitúa el marco común: las coordenadas norte del subterráneo se trasladan 11 m para el origen de ejes de torre. Por eso su caja Three queda x 0..34 y z aproximadamente -29..11, no centrada en la huella sobre rasante. Losas de 0.22 m son esquemáticas. ARQ-03 A-COTAS proporciona niveles P1..P14: 0, 2.55, 5.10, 7.65, 10.20, 12.75, 15.30, 17.85, 20.40, 22.95, 25.50, 28.05, 30.60 y 33.15 m (incluye rótulo PISO 3 NPT +5,10). Los niveles S1=-2.8 y S2=-5.6 m son aproximaciones esquemáticas. Plantas tipo repetidas en P1–P14 no significan que cada nivel tenga idéntica condición construida.

## Contrato espacial para Three.js

Las coordenadas CAD son metros `(este=x,norte=y,elevación=z)` con origen eje 1/A, x hacia eje 9, y hacia eje D. Blender usa Z-up `(este,norte,elevación)`; el exportador glTF convierte al estándar Y-up. Contrato GLB/Three resultante: `(X,Y,Z) = (este,elevación,-norte)`; no aplicar segunda rotación, recentrado ni escala. `[0,0,0]` queda `(0,0,0)`, `[34,18,0]` queda `(34,0,-18)`; elevación se conserva en Y. P1 a cota 0; pisos sobre rasante separados 2.55 m; S1/S2 aproximados -2.8/-5.6 m.

Cada malla lleva extras glTF `nivel` (`S2`, `S1`, `P1`…`P14`), `clase` y `fase` (`estructura`, `tabiqueria`, `terminaciones`); cada objeto conserva `procedencia` DXF/capa o supuesto de losa. Son clases de elementos para mapear en T2, no estados de avance. El Gantt fuente es MS Project XML (`ideas/recursos/A_Edificio_Mirador_Los_Aromos_14p/02_Carta_Gantt_A_Edificio_Mirador_Los_Aromos_MSProject.xml`); contiene UID, etiqueta y fechas/intervalos de plan. El manifiesto `etapas.json` relaciona tareas XML por UID, etiqueta e intervalo planificado con niveles/clases seleccionados; el mapeo es explícito y no implica estado ejecutado. No se extrapolan fechas ni avances. Objetos también nombrados con nivel y clase; colecciones separan estructura y arquitectura.

El manifiesto de Gantt usa solo evidencia semántica en el nombre de tarea: especialidad reconocible para clase y mención explícita de piso/nivel o subterráneo para nivel. No asigna todos los pisos a tareas sin nivel ni deduce estructura desde el número WBS; tareas sin evidencia suficiente se omiten. UID, nombre e intervalos son los del XML fuente, y `tipo` declara planificación, nunca ejecución.

Límites: representación esquemática de diseño, no levantamiento ni modelo constructivo; espesores representativos, subterráneos simplificados, muros como prismas cerrados extruidos de segmentos DXF, y geometría de planta tipo replicada. Vanos y carpinterías no se modelan como volumen real; no están representados detalles de armaduras, instalaciones, acabados, terreno ni condiciones particulares de cada piso. No incluye Obra B ni asigna estado de avance. GLB: `apps/web/public/modelos/mirador-los-aromos/mirador-los-aromos.glb`.
