"""Importación aislada del GLB y comprobación de cotas de muros por nivel."""
import bpy, os
ROOT=os.path.abspath(os.path.join(os.path.dirname(__file__),'../../../..'))
GLB=os.path.join(ROOT,'apps/web/public/modelos/mirador-los-aromos/mirador-los-aromos.glb')
DXF=os.path.join(ROOT,'ideas/recursos/A_Edificio_Mirador_Los_Aromos_14p/planos/ARQ-03_Corte.dxf')
import re
raw=open(DXF,encoding='latin1').read().splitlines()
pairs=[(raw[i].strip(),raw[i+1].strip()) for i in range(0,len(raw)-1,2)]
start=next(i for i,p in enumerate(pairs) if p==('2','ENTITIES'))
texts=[]; current=None
for code,value in pairs[start+1:]:
 if code=='0':
  if current and current['type']=='TEXT': texts.append(current['text'])
  if value=='ENDSEC': break
  current={'type':value,'text':''}
 elif current and code in ('1','3'): current['text']+=value
cotas={int(n):float(v.replace(',','.')) for text in texts for n,v in re.findall(r'PISO\s+(\d+)\s+NPT\s+\+([\d,]+)',text,re.I)}
assert len(cotas)==14 and cotas[3]==5.10 and cotas[14]==33.15,('ARQ-03 cotas incompletas',cotas)
bpy.ops.import_scene.gltf(filepath=GLB)
objects=bpy.context.scene.objects
for floor in ['S2','S1']+[f'P{i}' for i in range(1,15)]:
 obj=next(o for o in objects if o.name.startswith(floor+'_muro_hormigon'))
 coords=[obj.matrix_world @ v.co for v in obj.data.vertices]; zs=[p.z for p in coords]
 expect=cotas[int(floor[1:])] if floor.startswith('P') else (-2.8 if floor=='S1' else -5.6)
 assert abs(min(zs)-expect)<.02 and abs(max(zs)-(expect+2.4))<.02,(floor,min(zs),max(zs))
 # Signed volume of closed mesh, triangulated as a fan. Positive means outward winding.
 volume=0.0
 for poly in obj.data.polygons:
  pts=[obj.matrix_world @ obj.data.vertices[i].co for i in poly.vertices]
  for i in range(1,len(pts)-1):
   a,b,c=pts[0],pts[i],pts[i+1]
   volume += a.dot(b.cross(c))/6.0
 assert volume>0,(floor,'normal de muro hacia dentro o volumen nulo',volume)
 slab=next(o for o in objects if o.name.startswith(floor+'_losa'))
 slab_volume=0.0
 for poly in slab.data.polygons:
  pts=[slab.matrix_world @ slab.data.vertices[i].co for i in poly.vertices]
  for i in range(1,len(pts)-1):
   a,b,c=pts[0],pts[i],pts[i+1]
   slab_volume += a.dot(b.cross(c))/6.0
 assert slab_volume>0,(floor,'normal de losa hacia dentro',slab_volume)
 print(floor,'elevación',min(zs),max(zs),'volumen muro/losa',volume,slab_volume)
