# Planet Reborn: notas para quem mexe no código

- Textos do jogo em pt-BR. Falas de Alex e Maya não marcam gênero de Alex.
- `src/sim` não importa nada de `src/render`, `src/ui` ou do navegador. A comunicação sai por `sim.bus`. A simulação avança em passos fixos (`STEP`) e é determinística pela semente.
- Conteúdo e balanceamento ficam em `src/data`. Depois de mudar custos, tempos ou metas, rode `npm test`: o robô em `tests/bot.ts` precisa terminar as três campanhas em cerca de 2 h de jogo.
- O planeta é uma esfera de raio `R` (`src/sim/planet/planet.ts`). Posições são direções unitárias; distâncias são ângulo vezes `R`.
- Campos novos em `GameState` precisam de valor padrão ao carregar salvamentos antigos.
- Preact 11 não acrescenta `px` a números em `style`: escreva a unidade.
- `window.game` existe em desenvolvimento e com `#teste` no endereço, para testes de navegador.
- `vite build --mode single` gera o arquivo único em `dist-single/`.
