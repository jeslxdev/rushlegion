# Rush Legion

Jogo 3D de corrida e combate para navegador. Conduza os guerreiros pela ponte, escolha equipamentos nos altares e enfrente o Titã.

Use A/D, as setas, o controle Xbox ou arraste na tela. Pressione P para pausar.

## Execução local pelo titular

Com Node.js instalado, execute `node build.cjs` e abra `Rush-Legion.html`. Para servir os arquivos por HTTP, use `index.html`, `game.js`, `legionData.js`, `three.js`, `feilen.svg`, `LICENSE` e `THREE-LICENSE.txt`.

## Direitos autorais

© 2026 jeslxdev. Todos os direitos reservados. Consulte a [licença proprietária](LICENSE). O [Three.js](THREE-LICENSE.txt) mantém sua licença MIT.

## Modelagem

O Blender 4.3 gera as peças em `legionData.js` e a oficina em `Rush-Legion.blend`. Execute `blender -b --factory-startup --python-exit-code 1 -P art/legion.py` na raiz para reconstruir ambos. A cena Travessia demonstra os movimentos de rotação e flutuação. O jogo sincroniza a animação dos guerreiros, os impactos e a iluminação com a partida.
