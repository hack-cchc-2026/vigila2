# Exporta YOLO-World (yolov8s-worldv2, Ultralytics, AGPL-3.0) con el vocabulario de materiales
# de la Obra A (src/red/vocabulario-obra.json) a ONNX, para correr en el navegador.
#
# Uso, en un entorno aparte (no en el repo):
#   python -m venv venv && venv/Scripts/pip install torch torchvision --index-url https://download.pytorch.org/whl/cpu
#   venv/Scripts/pip install ultralytics onnx onnxslim "git+https://github.com/ultralytics/CLIP.git"
#   venv/Scripts/python <repo>/apps/web/scripts/export-site-detector.py
# Deja public/models/site-detector.onnx y public/models/site-detector.json.
import json
import pathlib
import shutil

from ultralytics import YOLOWorld

web = pathlib.Path(__file__).resolve().parent.parent
vocabulario = json.loads((web / "src/red/vocabulario-obra.json").read_text(encoding="utf-8"))
prompts = [v["prompt"] for v in vocabulario]

modelo = YOLOWorld("yolov8s-worldv2.pt")  # se descarga en la carpeta actual
modelo.set_classes(prompts)
ruta = modelo.export(format="onnx", imgsz=640, opset=12, simplify=True)

destino = web / "public/models/site-detector.onnx"
shutil.copy(ruta, destino)
meta = {
    "clases": [v["nombre"] for v in vocabulario],
    "persona": next(i for i, v in enumerate(vocabulario) if v.get("persona")),
    "modelo": "yolov8s-worldv2 + vocabulario del presupuesto de la Obra A",
    "licencia": "AGPL-3.0 (Ultralytics)",
}
(web / "public/models/site-detector.json").write_text(json.dumps(meta, ensure_ascii=False, indent=2), encoding="utf-8")
print("listo:", destino, destino.stat().st_size // 1024, "KB")
