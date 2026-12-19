"""Exporta mapeo mínimo de planificación MS Project a niveles/clases 3D."""
import json, os, xml.etree.ElementTree as ET
ROOT=os.path.abspath(os.path.join(os.path.dirname(__file__), '../../../..'))
SOURCE='ideas/recursos/A_Edificio_Mirador_Los_Aromos_14p/02_Carta_Gantt_A_Edificio_Mirador_Los_Aromos_MSProject.xml'
OUT=os.path.join(ROOT,'apps/web/public/modelos/mirador-los-aromos/etapas.json')
NS={'m':'http://schemas.microsoft.com/project'}
def main():
 root=ET.parse(os.path.join(ROOT,SOURCE)).getroot(); rows=[]
 for t in root.findall('.//m:Task',NS):
  get=lambda k: t.findtext('m:'+k,default='',namespaces=NS)
  name=get('Name'); low=name.lower(); levels=[]; classes=[]
  if any(x in low for x in ('estructura','hormigon','hormigón','muro','muros')): classes+=['muro_hormigon','nucleo']
  if 'losa' in low: classes+=['losa']
  if 'tabiquer' in low: classes+=['tabique']
  if 'ventana' in low: classes+=['ventana']
  if 'puerta' in low: classes+=['puerta']
  if any(x in low for x in ('terminacion','terminación')): classes+=['ventana','puerta']
  import re
  for n in re.findall(r'(?i)(?:piso|nivel|p)\s*(\d{1,2})',name):
   if 1<=int(n)<=14: levels.append('P'+str(int(n)))
  if any(x in low for x in ('subterr','fundacion','fundación')): levels += ['S1','S2']
  for n in re.findall(r'(?i)nivel\s*-([12])',name): levels.append('S'+n)
  # No inferir clase estructural desde WBS: ramas amplias incluyen otras especialidades.
  # Niveles se asignan solo con referencia explícita de piso/subterráneo en el nombre.
  if classes or levels:
   rows.append({'uid':int(get('UID')),'etiqueta':name,'inicio':get('Start') or None,'fin':get('Finish') or None,'niveles':sorted(set(levels)),'clases':sorted(set(classes))})
 with open(OUT,'w',encoding='utf8') as f: json.dump({'fuente':SOURCE,'tipo':'planificado; no representa avance ejecutado','tareas':rows},f,ensure_ascii=False,indent=2);f.write('\n')
 print('Gantt',len(rows),'tareas mapeadas ->',OUT)
if __name__=='__main__': main()
