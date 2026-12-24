#!/bin/zsh
cd "${0:A:h}" || exit 1
if curl -fsS --noproxy '*' --max-time 2 http://127.0.0.1:8765/index.html 2>/dev/null | grep -q 'name="q-local"'; then
  open 'http://127.0.0.1:8765/#flash'
else
  python3 tools/q_studio.py
fi
