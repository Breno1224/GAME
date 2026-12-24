# Planet Reborn

Jogo 3D de estratégia, sobrevivência, construção, automação e restauração planetária, para um jogador. Roda no navegador (WebGL2), em português.

Alex (engenharia) e Maya (biologia) chegam a um planeta destruído. Você coleta recursos, constrói máquinas, automatiza a produção, pesquisa tecnologias e recupera o planeta. A câmera vai do chão até a órbita.

## Jogar

```bash
npm install
npm run dev
```

Abra http://127.0.0.1:5173.

- `npm run build` gera a versão para hospedar em `dist/`.
- `npm run build:single` gera um único arquivo, `dist-single/index.html`, que abre com dois cliques e funciona sem internet.

## Controles

| Ação | Mouse e teclado | Toque |
| --- | --- | --- |
| Mover a câmera | arrastar com o botão direito, WASD | arrastar |
| Zoom | rolagem | pinça |
| Girar | botão do meio, Q e E | girar dois dedos |
| Selecionar | clique, arrastar seleciona vários | toque |
| Dar ordem | clique direito (Shift enfileira) | toque longo |
| Construir, pesquisar, tecnologias | B, P, T | barra inferior |
| Missões, mapa, inventário, planeta, diário, trabalho | J, M, I, G, L, O | barra inferior |
| Pausa e velocidade | Espaço, 1, 2, 3 | barra superior |
| Desempenho | F3 | |

## Campanhas

| Planeta | Dificuldade | Missões | Problema central |
| --- | --- | --- | --- |
| EDEN-01 | Fácil | 10 | aquecimento extremo |
| NEXUS-07 | Normal | 6 | contaminação e radiação de guerra |
| HELIOS-09 | Difícil | 6 | campo magnético em colapso |

O jogo salva sozinho a cada minuto, por campanha, no navegador. O menu também copia e importa o salvamento como texto.

## Organização

| Pasta | Conteúdo |
| --- | --- |
| `src/core` | matemática, sorteio com semente, barramento de eventos |
| `src/data` | recursos, construções, receitas, tecnologias, indicadores e campanhas (só dados) |
| `src/sim` | simulação pura, sem nada visual: tarefas, produção, energia, logística, ambiente, eventos, missões |
| `src/render` | Three.js: planeta, água, vegetação, modelos, efeitos, câmera |
| `src/game` | controle da partida, entrada e salvamento |
| `src/audio` | música e efeitos gerados por código |
| `src/ui` | interface em Preact |
| `tests` | testes e um robô que joga as três campanhas até o fim |

Para criar conteúdo novo, edite `src/data`. Uma construção, receita, tecnologia ou missão nova não exige mudar a simulação.

## Verificar

```bash
npm run typecheck
npm test
npm run simulate
```
