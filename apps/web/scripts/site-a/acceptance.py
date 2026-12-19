"""Puente de compatibilidad a la aceptación canónica sin dependencias: aceptacion.cjs."""
import os
import subprocess

SCRIPT = os.path.join(os.path.dirname(__file__), "acceptance.cjs")
raise SystemExit(subprocess.call(["node", SCRIPT]))
