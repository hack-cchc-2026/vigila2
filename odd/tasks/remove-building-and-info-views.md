# Tarea: retirar edificio y vistas informativas
Estado: completado

## Specs

### S1
«Mira vamos a sacar toda la sección de mirador los alamos.. todo ese modelo del edificio hay que eliminarlo.»

### S2
«luego Arquitectura y nucleos también los vamos a sacar.. más adelante vamos a seguir restrucutrando la web»

## Tasks

- [x] T1 S1–S2: Retirar desde la web el edificio Mirador Los Aromos y las vistas Arquitectura y Núcleos; añadir pruebas de navegación y actualizar la documentación vigente. Commit `3da903b` (límite coherente de eliminación: 30 archivos, +125/−2121; sin publicación).

## Log

- L1: «Mira vamos a sacar toda la sección de mirador los alamos.. todo ese modelo del edificio hay que eliminarlo. luego Arquitectura y nucleos también los vamos a sacar.. más adelante vamos a seguir restrucutrando la web»
- L2: Mapeo para implementación: «Mirador Los Aromos» corresponde al edificio; «Núcleos» corresponde a módulos; «Arquitectura» corresponde a arquitectura. Mantener mapas independientes, datos de demo y dashboard.
- L3: Tres URLs antiguas vuelven a 2D; Edge en Vite Preview confirmó las tres vistas restantes. Build con `npm ci` temporal limpio pasó: inventario compartido presente, modelo ausente y planes y detector conservados; la instalación local carece de Tailwind/daisyUI. Pasaron 51 pruebas de funciones, 3 de entorno y 9 comprobaciones de cámara. Espejo pendiente (Engram no disponible).
