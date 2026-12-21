#!/bin/bash
# Abre o Spyro no Mac.
cd "$(dirname "$0")" || exit 1
export PATH="$PATH:/usr/local/bin:/opt/homebrew/bin"
PORT="${PORT:-3777}"

pausa() { echo; read -r -p "Aperte Enter para fechar."; }

if ! node -e 'const [a,b]=process.versions.node.split(".").map(Number);process.exit(a>22||(a===22&&b>=13)?0:1)' 2>/dev/null; then
  echo "Falta instalar o Node.js, versão 22.13 ou mais nova."
  echo "Vou abrir a página: baixe a versão LTS, instale e abra este arquivo de novo."
  open "https://nodejs.org/pt/download"
  pausa; exit 1
fi

achou=""
for app in "Google Chrome" "Microsoft Edge"; do
  if [ -d "/Applications/$app.app" ] || [ -d "$HOME/Applications/$app.app" ]; then achou=1; fi
done
if [ -z "$achou" ]; then
  echo "Falta instalar o Google Chrome. O Safari não funciona com o Spyro."
  open "https://www.google.com/chrome/"
  pausa; exit 1
fi

if [ ! -d node_modules/playwright-core ]; then
  echo "Preparando o Spyro. Isso só acontece na primeira vez..."
  if ! npm ci --omit=dev --no-fund --no-audit; then
    echo "Não consegui preparar o Spyro. Confira a internet e abra este arquivo de novo."
    pausa; exit 1
  fi
fi

echo
echo "O Spyro vai abrir no navegador. Deixe esta janela aberta enquanto usar."
echo "Para fechar o Spyro, feche esta janela."
echo
(sleep 2; open "http://localhost:$PORT") &
node server.js
pausa
