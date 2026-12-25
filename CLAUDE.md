# Planet Reborn: notas para quem mexe no código

- Textos do jogo em pt-BR. Falas de Alex e Maya não marcam gênero de Alex.
- `src/sim` não importa nada de `src/render`, `src/ui` ou do navegador. A comunicação sai por `sim.bus`. A simulação avança em passos fixos (`STEP`) e é determinística pela semente.
- Conteúdo e balanceamento ficam em `src/data`. Depois de mudar custos, tempos ou metas, rode `npm test`: o robô em `tests/bot.ts` precisa terminar as quatro campanhas em cerca de 2 h de jogo com a dupla original (com Lia e Téo fica mais curto).
- O planeta é uma esfera de raio `R` (`src/sim/planet/planet.ts`). Posições são direções unitárias; distâncias são ângulo vezes `R`.
- Pessoas: regras em `src/sim/systems/population.ts`, `health.ts` e `kids.ts`; números em `src/data/people.ts` e `diseases.ts`. Quem pode fazer o quê passa por `sim.canDo`. Retrato (`src/ui/portrait.tsx`) e modelo 3D (`src/render/models/people.ts`) usam a mesma ficha `look`.
- Evite listas fixas de nomes: a colônia vai de 2 a 50 pessoas.
- O guia inicial (`src/game/tutorial.ts`) confere o estado real; se mudar o começo do jogo, confira os passos.
- Campos novos em `GameState` precisam de valor padrão ao carregar salvamentos antigos.
- Preact 11 não acrescenta `px` a números em `style`: escreva a unidade.
- `window.game` existe em desenvolvimento e com `#teste` no endereço, para testes de navegador.
- `vite build --mode single` gera o arquivo único em `dist-single/`.
- Formas de tela: celular deitado é `(orientation: landscape) and (max-height: 500px)`, celular em pé é largura até 760px. O critério está no CSS e em `src/ui/screen.ts`; mude nos dois. Tudo que encosta na borda usa `--st`, `--sr`, `--sb` e `--sl` (entalhe da câmera).
- No toque não existe passar o mouse por cima: informação que só aparece em `data-tip` ou no hover precisa de outro caminho.
- Estações (`src/sim/systems/seasons.ts`) valem por `sfx(sim, chave)`: some efeito novo em `SeasonFx`, não em cada sistema. Vulcões, mar, robôs, enfeites, gelo e retratos têm um arquivo cada em `src/sim/systems` e números em `src/data`.
- Só Boreas-12 tem gelo: `sim.ice` é nulo nos outros. Construção ou tecnologia exclusiva de lá leva `ice: true`; na interface, filtre com `sim.exists` e `sim.techExists`.
- As ilhas são calculadas a partir do terreno (`findIsles`) e podem erguer montes no fundo do mar: mudar a geração muda a ordem delas em `state.isles`.
- `state.past` guarda retratos leves do planeta (`evolution.ts`) e `state.photos`, imagens pequenas. Os dois têm limite, para o salvamento caber no `localStorage`.
- `npm run apk` gera o aplicativo Android (`android/`). A casca chama `window.planetReborn.back()` e `.hide()`, e oferece `window.PlanetShell.savePhoto` (galeria); as versões usam sempre a mesma `android/debug.keystore`, senão o Android recusa a atualização por cima.
