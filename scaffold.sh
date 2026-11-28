#!/usr/bin/env bash
# Run once from the folder that CONTAINS forge-deploy, to create the empty sibling repos.
set -e
for r in forge-identity forge-tracker forge-gateway forge-ai; do
  mkdir -p "../$r"
  if [ ! -d "../$r/.git" ]; then
    (cd "../$r" && git init -q && printf "# $r\n" > README.md && printf ".env\ngen/\nnode_modules/\n__pycache__/\n.venv/\n*.log\n" > .gitignore && git add -A && git commit -qm "chore: initial commit" && echo "created $r")
  fi
done
