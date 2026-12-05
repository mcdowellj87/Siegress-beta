#!/bin/zsh
cd "$(dirname "$0")"
NODE="$HOME/.nvm/versions/node/v23.10.0/bin/node"
if [[ ! -x "$NODE" ]]; then NODE="$(command -v node)"; fi
exec "$NODE" node_modules/vite/bin/vite.js --host 127.0.0.1 --port 5179 --strictPort
