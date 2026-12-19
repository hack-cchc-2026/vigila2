---
description: Subir el trabajo con el flujo del equipo (rama, commit pequeño, pull de main, push, PR)
---
Sube los cambios actuales con el flujo de Vigila2:

1. `git status`: revisa qué cambió. Si hay `.env`, claves, tokens, teléfonos o datos personales, **detente y avisa**.
2. Si estás en `main`, crea una rama: `agente/<nombre>` o `idea/<tema>`.
3. Corre el check o build de lo que tocaste (ver AGENTS.md → Comandos). Si falla, arréglalo antes de seguir.
4. Commit pequeño con mensaje en español: `<agente o área>: qué hace`.
5. `git fetch` y trae lo último de `main` (`git pull --rebase origin main` si tu rama no está publicada; si ya lo está, `git merge origin/main`).
6. `git push -u origin <rama>`. **Nunca** `--force`.
7. Abre el PR con `gh pr create --base main` y una tabla corta: qué, dónde, cómo se probó.

Responde con el link del PR y una línea de qué falta.
