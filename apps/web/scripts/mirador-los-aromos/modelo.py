# Genera GLB esquemático desde entidades arquitectónicas DXF de la Obra A.
# Desde raíz: blender --background --factory-startup --python apps/web/scripts/mirador-los-aromos/modelo.py
import bpy
import math
import os
from collections import defaultdict

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), "../../../.."))
PLANOS = os.path.join(ROOT, "ideas/recursos/A_Edificio_Mirador_Los_Aromos_14p/planos")
SALIDA = os.path.join(ROOT, "apps/web/public/modelos/mirador-los-aromos/mirador-los-aromos.glb")
PASO = 2.55
FUENTES = {"A-MURO-HA": ("muro_hormigon", "estructura"), "A-NUCLEO": ("nucleo", "estructura"),
           "A-TABIQUE": ("tabique", "tabiqueria"), "A-VENTANA": ("ventana", "terminaciones"), "A-PUERTA": ("puerta", "terminaciones")}


def leer_dxf(path):
    raw = open(path, encoding="latin1").read().splitlines()
    pares = [(raw[i].strip(), raw[i + 1].strip()) for i in range(0, len(raw) - 1, 2)]
    inicio = next(i for i, p in enumerate(pares) if p == ("2", "ENTITIES"))
    entidades, actual = [], None
    for codigo, valor in pares[inicio + 1:]:
        if codigo == "0":
            if actual: entidades.append(actual)
            if valor == "ENDSEC": break
            actual = {"tipo": valor, "capa": "0", "g": []}
        elif actual:
            if codigo == "8": actual["capa"] = valor
            actual["g"].append((codigo, valor))
    return entidades


def val(e, codigo, default=0):
    return float(next((v for c, v in e["g"] if c == codigo), default))


def leer_geometria(path, desplaza_norte=0):
    """LINE y segmentos rectos de LWPOLYLINE; descarta cotas, ejes y rótulo."""
    resultado = defaultdict(list)
    for e in leer_dxf(path):
        capa = e["capa"]
        if capa not in FUENTES: continue
        if e["tipo"] == "LINE":
            # Los códigos DXF son strings ("10", no int 10).
            resultado[capa].append(((val(e, "10"), val(e, "20") - desplaza_norte), (val(e, "11"), val(e, "21") - desplaza_norte)))
        elif e["tipo"] == "LWPOLYLINE":
            xs = [float(v) for c, v in e["g"] if c == "10"]
            ys = [float(v) - desplaza_norte for c, v in e["g"] if c == "20"]
            pts = list(zip(xs, ys))
            pares = list(zip(pts, pts[1:]))
            if len(pts) > 2 and any(c == "70" and (int(v) & 1) for c, v in e["g"]):
                pares.append((pts[-1], pts[0]))
            for a, b in pares: resultado[capa].append((a, b))
    return resultado


def nivel_id(etiqueta):
    return etiqueta


def crear_muros(path, etiqueta, elevacion, coleccion, desplaza_norte=0):
    grupos = leer_geometria(path, desplaza_norte)
    for capa, segmentos in grupos.items():
        vertices, caras = [], []
        for a, b in segmentos:
            # Muros portantes y tabiques provienen de trazos de muro/planta;
            # aberturas, ventanas y puertas no son muros de piso a cielo.
            if capa not in ("A-MURO-HA", "A-NUCLEO", "A-TABIQUE"): continue
            dx, dz = b[0] - a[0], b[1] - a[1]
            largo = math.hypot(dx, dz)
            if largo < 0.02: continue
            g = 0.18 if capa in ("A-MURO-HA", "A-NUCLEO") else 0.07
            nx, nz = -dz / largo * g / 2, dx / largo * g / 2
            i = len(vertices)
            vertices.extend([(a[0]+nx,a[1]+nz,0),(b[0]+nx,b[1]+nz,0),
                             (b[0]-nx,b[1]-nz,0),(a[0]-nx,a[1]-nz,0),
                             (a[0]+nx,a[1]+nz,2.4),(b[0]+nx,b[1]+nz,2.4),
                             (b[0]-nx,b[1]-nz,2.4),(a[0]-nx,a[1]-nz,2.4)])
            # Cada prisma es cerrado y con winding exterior; hace además
            # explícita la envolvente sólida derivada del trazo.
            caras.extend([tuple(i+j for j in f) for f in
                          ((0,1,2,3),(4,7,6,5),(0,4,5,1),(1,5,6,2),(2,6,7,3),(3,0,4,7))])
        if not vertices: continue
        clase, fase = FUENTES[capa]
        mesh = bpy.data.meshes.get(clase + "_" + os.path.basename(path) + "_" + capa)
        if mesh is None:
            mesh = bpy.data.meshes.new(clase + "_" + os.path.basename(path) + "_" + capa)
            mesh.from_pydata(vertices, [], caras); mesh.update()
        obj = bpy.data.objects.new(etiqueta + "_" + clase, mesh)
        coleccion.objects.link(obj); obj.location = (0, 0, elevacion)
        obj["nivel"] = etiqueta; obj["clase"] = clase
        obj["procedencia"] = os.path.basename(path) + " · capa " + capa
        obj["fase"] = fase


def caja(nombre, centro, escala, coleccion, nivel, clase, fase="estructura", procedencia="ARQ-01_Planta_Tipo.dxf · losa esquemática"):
    clave = "losa_" + str(escala)
    mesh = bpy.data.meshes.get(clave)
    if mesh is None:
        verts = [(-escala[0]/2, -escala[1]/2, -escala[2]/2), (escala[0]/2, -escala[1]/2, -escala[2]/2),
                 (escala[0]/2, escala[1]/2, -escala[2]/2), (-escala[0]/2, escala[1]/2, -escala[2]/2),
                 (-escala[0]/2, -escala[1]/2, escala[2]/2), (escala[0]/2, -escala[1]/2, escala[2]/2),
                 (escala[0]/2, escala[1]/2, escala[2]/2), (-escala[0]/2, escala[1]/2, escala[2]/2)]
        faces = [(0,3,2,1),(4,5,6,7),(0,1,5,4),(1,2,6,5),(2,3,7,6),(3,0,4,7)]
        mesh = bpy.data.meshes.new(clave); mesh.from_pydata(verts, [], faces); mesh.update()
    obj = bpy.data.objects.new(nombre, mesh); coleccion.objects.link(obj); obj.location = centro
    obj["nivel"] = nivel; obj["clase"] = clase; obj["fase"] = fase; obj["procedencia"] = procedencia
    mat = bpy.data.materials.get("hormigon") or bpy.data.materials.new("hormigon")
    mat.diffuse_color = (0.66, 0.68, 0.70, 1); obj.data.materials.append(mat)


def main():
    bpy.ops.object.select_all(action="SELECT"); bpy.ops.object.delete(use_global=False)
    estructura = bpy.data.collections.new("ObraA_Estructura_esquematica")
    bpy.context.scene.collection.children.link(estructura)
    arquitectura = bpy.data.collections.new("ObraA_Arquitectura_desde_DXF")
    bpy.context.scene.collection.children.link(arquitectura)
    # Origen/huella según ejes de planta ARQ-01 (coincide con datos.ts); cotas esquemáticas ARQ-03.
    cotas = [0, 2.55, 5.10, 7.65, 10.20, 12.75, 15.30, 17.85, 20.40, 22.95, 25.50, 28.05, 30.60, 33.15]
    niveles = [("S2", -5.6, "ARQ-02_Planta_Subterraneo.dxf", 11, (34,40), (17,9)),
               ("S1", -2.8, "ARQ-02_Planta_Subterraneo.dxf", 11, (34,40), (17,9))]
    niveles += [("P%d" % n, cotas[n-1], "ARQ-01_Planta_Tipo.dxf", 0, (34,18), (17,9)) for n in range(1,15)]
    for etiqueta, elev, fuente, desplaza_norte, dimensiones, centro in niveles:
        caja(etiqueta+"_losa", (centro[0],centro[1],elev), (dimensiones[0],dimensiones[1],0.22), estructura, etiqueta, "losa",
             procedencia=("ARQ-02_Planta_Subterraneo.dxf · A-MURO-HA; losa esquemática 34×40m; A-EJES ‘PROYECCIÓN TORRE’ y norte CAD menos 11m" if desplaza_norte else "ARQ-01_Planta_Tipo.dxf · A-MURO-HA; ejes 1–9/A–D, huella 34×18m; espesor 0.22m esquemático"))
        crear_muros(os.path.join(PLANOS, fuente), etiqueta, elev, arquitectura, desplaza_norte)
    escena = bpy.context.scene
    escena["obra"] = "Obra A · Edificio Mirador Los Aromos (ficticio)"
    escena["unidades"] = "metros"
    escena["transformacion"] = "CAD (este,norte,elevacion) -> Blender (x,y,z) Z-up -> GLB/Three (este,elevacion,-norte); exporter glTF aplica conversión Y-up estándar"
    escena["origen"] = "cruce eje 1 / eje A; Blender X hacia eje 9, Y hacia eje D; glTF X este, Z=-norte, Y elevación"
    escena["niveles"] = "ARQ-03 A-COTAS: P1..P14 = 0,2.55,5.10,7.65,10.20,12.75,15.30,17.85,20.40,22.95,25.50,28.05,30.60,33.15m; subterráneos esquemáticos S1=-2.8m,S2=-5.6m"
    escena["fases"] = "estructura, tabiqueria, terminaciones: clases de elemento por capa DXF; no equivalen a avance ejecutado"
    escena["gantt_fuente"] = "ideas/recursos/A_Edificio_Mirador_Los_Aromos_14p/02_Carta_Gantt_A_Edificio_Mirador_Los_Aromos_MSProject.xml"
    escena["limites"] = "plantas tipo repetidas; subterráneos esquemáticos; espesores representativos; no modelo constructivo ni estado real"
    os.makedirs(os.path.dirname(SALIDA), exist_ok=True)
    bpy.ops.export_scene.gltf(filepath=SALIDA, export_format="GLB", use_selection=False, export_extras=True)
    print("Generado", SALIDA, "objetos", len(escena.objects))


if __name__ == "__main__":
    if not bpy.app.background:
        raise RuntimeError("La generación destructiva solo se permite en Blender --background")
    main()
