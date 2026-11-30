#!/usr/bin/env bash
# Creates the Sprite, puts this repo on it, runs the tests there and starts the agent as a
# service that comes back whenever the Sprite wakes. Usage: ./setup-sprite.sh [git-url]
set -euo pipefail
NAME="${SPRITE_NAME:-nuntio-allowance}"   # the OpenRouter connector is shared with names starting "nuntio"
REPO="${1:-$(git config --get remote.origin.url | sed 's#git@github.com:#https://github.com/#')}"
SPRITE="${SPRITE_BIN:-$(command -v sprite || echo "$HOME/.local/bin/sprite")}"

"$SPRITE" list 2>/dev/null | grep -qw "$NAME" || "$SPRITE" create --skip-console "$NAME"
"$SPRITE" use "$NAME"
"$SPRITE" exec --no-stdin -- bash -c "cd /home/sprite && (test -d nuntio-allowance && cd nuntio-allowance && git pull --ff-only || git clone '$REPO' nuntio-allowance) && cd /home/sprite/nuntio-allowance && node --test test.mjs"
"$SPRITE" exec --no-stdin -- bash -c "sprite-env services list | grep -qw allowance && sprite-env services restart allowance || sprite-env services create allowance --cmd node --args /home/sprite/nuntio-allowance/server.mjs --http-port 8080"
echo "Connectors this Sprite can reach:"
"$SPRITE" exec --no-stdin -- bash -c "curl -s https://api.sprites.dev/v1/gateway/list | head -c 1500"; echo
"$SPRITE" info | grep -iE "url|name" || true
echo "Open it: $SPRITE proxy 8080, then http://localhost:8080"
