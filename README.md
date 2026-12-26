# Planet Reborn

Jogo 3D de estratégia, sobrevivência, construção, automação e restauração planetária, para um jogador. Roda no navegador (WebGL2), em português.

Alex (engenharia) e Maya (biologia) chegam a um planeta destruído. Você coleta recursos, constrói máquinas, automatiza a produção, pesquisa tecnologias e recupera o planeta. Lia (medicina) e Téo (mineração) podem se juntar à dupla, as famílias têm filhos e a colônia cresce até 50 pessoas. Há estações do ano, vulcões, mar com barcos e ilhas, robôs ajudantes, enfeites para a vila, foguetes com satélites e uma estação espacial, balão, teleférico, cachoeiras, animais lendários, um rádio que conta uma história à noite, um museu e um comparador do planeta antes e depois. As pessoas têm gostos, amizades, casamentos e aniversários; dá para moldar o terreno, explorar o mundo de jipe, trazer espécies extintas de volta e erguer uma cidade na lua. A câmera vai do chão até a órbita.

## Jogar

```bash
npm install
npm run dev
```

Abra http://127.0.0.1:5173.

- `npm run build` gera a versão para hospedar em `dist/`.
- `npm run build:single` gera um único arquivo, `dist-single/index.html`, que abre com dois cliques e funciona sem internet.

## Aplicativo Android

`npm run apk` gera `android/build/PlanetReborn.apk`: o jogo inteiro dentro de um aplicativo em tela cheia, deitado, que funciona sem internet. Precisa do Android 7 ou mais novo, com o Android System WebView na versão 111 ou mais nova.

O script precisa de JDK 11+ e de poucas ferramentas (`apt-get install aapt apksigner zipalign dalvik-exchange zip` no Ubuntu); não usa Gradle nem Android Studio. A assinatura é uma chave de desenvolvimento (`android/debug.keystore`, senha pública de costume), suficiente para instalar direto no aparelho e atualizar por cima. Para publicar em loja, use uma chave própria e guardada, com `KEYSTORE` e `KEYSTORE_PASS`.

A tela se ajusta ao celular deitado (a partir de 640×360), ao celular em pé, ao tablet e ao computador.

## Controles

| Ação | Mouse e teclado | Toque |
| --- | --- | --- |
| Mover a câmera | arrastar com o botão direito, WASD | arrastar |
| Zoom | rolagem | pinça |
| Girar | botão do meio, Q e E | girar dois dedos |
| Selecionar | clique, arrastar seleciona vários | toque |
| Dar ordem | clique direito (Shift enfileira) | toque longo |
| Construir, pesquisar, tecnologias | B, P, T | barra inferior |
| População, saúde, evolução | N, V, K | barra inferior |
| Órbita, museu | U, Y | barra inferior, Espaço e Vila |
| Coleta automática (liga e desliga) | 4 | chave abaixo da equipe |
| Lendas, rádio, bandeira | 5, 6, 7 | barra inferior, Mundo e Vila |
| Observatório, colônias, lua | 8, 9, 0 | barra inferior, Espaço |
| Jipe, guia de animais e plantas | `,` e `.` | barra inferior, Mundo |
| Família e festas, conselho | `;` e `/` | barra inferior, Vila |
| Andar com uma pessoa | WASD, Shift corre, mouse olha, E age, 1 a 4 escolhem a ação, Esc sai | Vila, Andar: polegar esquerdo anda, direito olha, botões agem |
| Missões, mapa, inventário, planeta, diário, trabalho | J, M, I, G, L, O | barra inferior |
| Pausa e velocidade | Espaço, 1, 2, 3 | barra superior |
| Fechar o que está aberto | Esc | botão voltar (aplicativo) |
| Desempenho | F3 | |

## Campanhas

| Planeta | Dificuldade | Missões | Problema central |
| --- | --- | --- | --- |
| EDEN-01 | Fácil | 10 | aquecimento extremo |
| NEXUS-07 | Normal | 6 | contaminação e radiação de guerra |
| HELIOS-09 | Difícil | 6 | campo magnético em colapso |
| BOREAS-12 | Normal | 7 | tudo congelado: é preciso derreter o planeta e descobrir quem apagou o sol |

Um robô termina cada campanha em cerca de 2 h de jogo só com a dupla, e em 70 a 85 min com a equipe de quatro.

## Natureza e vila

- **Estações:** viram a cada 12 min e dependem do clima e do estado do planeta. Em um mundo morto há seca, poeira e noite longa; com 30% de restauração elas suavizam e, com o planeta vivo, voltam primavera, verão, outono e inverno. Mudam plantio, sol, vento, sede e desastres.
- **Vulcões:** a pressão sobe, a montanha treme e a erupção vem, leve (um rio de lava curto) ou forte (três rios, pedras longe e cinza cobrindo o sol). A Estação sismológica avisa antes, diz a força e alivia a pressão. Depois, o solo em volta fica mais fértil e surgem jazidas.
- **Mar:** com água suficiente, o Porto lança barcos que pescam, limpam a água ou visitam ilhas. Cada ilha guarda uma história e aceita um posto que produz sozinho.
- **Robôs ajudantes:** saem da Oficina de robôs e cada um recebe uma função: carregar, plantar, consertar, construir ou coletar.
- **Decoração:** caminhos (anda-se mais rápido), canteiros, bancos, postes, mastro, estátua, fonte e parquinho. O aconchego da vila faz a equipe descansar melhor.
- **Antes e depois:** um globo compara o planeta do pouso com qualquer momento da partida e passa a transformação inteira em segundos. O jogo fotografa a vila a cada missão, e o modo foto esconde a interface.
- **Boreas-12:** o gelo derrete em volta de Braseiros e Torres de degelo e, aos poucos, no planeta inteiro. Ruínas presas no gelo contam o que aconteceu.

## Espaço, museu e prédios vivos

- **Foguetes:** a tecnologia Foguetes libera a Plataforma de lançamento. A equipe monta, a rede de energia transforma água em combustível e o foguete sobe quando o tempo está aberto. A câmera acompanha, se você quiser.
- **Satélites:** o cartógrafo revela o mapa inteiro, o meteorológico prevê desastres e dobra o aviso, o solar manda energia dia e noite, e cada planeta tem o seu: guarda-sol, trégua, sentinela ou reparo da Coroa.
- **Lixo espacial:** a civilização antiga deixou de 16 a 32 pedaços em órbita, que podem acertar foguetes e satélites. O rebocador recolhe tudo e manda peças para baixo.
- **Estação espacial:** cinco módulos, lançados um a um. Quem mora lá conserta satélites, pesquisa e fabrica, e volta de cápsula. Precisa de mantimentos.
- **Museu:** sete coleções com peças de ruínas, ilhas, vulcões, mar, crianças, órbita e da própria colônia. Cada peça tem uma história e cada coleção completa dá um bônus permanente.
- **Prédios que mudam com o planeta:** poeira e ferrugem (ou geada) no começo, tinta nova quando o ar melhora e, por fim, trepadeiras, flores e hortas nos telhados. A cor de cada fachada pode ser escolhida.

## Vento, céu, lendas e rádio

- **Coleta automática:** uma chave abaixo da equipe. Ligada, quem está livre busca o que estiver acabando, até a reserva escolhida em Trabalho, Coleta. Ordens diretas, obras e metas de estoque vêm antes.
- **Energia eólica:** o vento muda de um lugar para outro, e setas no terreno mostram onde é forte. Três turbinas ou mais, bem espaçadas, formam um parque e rendem mais; o Aerogerador gigante fica em morros ou no mar raso.
- **Cachoeiras:** nove por planeta, a primeira na saída do lago perto da base (em Boreas-12, congelada até o degelo). A Usina da cachoeira e a Roda-d'água geram energia dia e noite.
- **Colmeias:** dão mel, que anima quem come e ajuda doentes a sarar, e aumentam a colheita dos campos próximos.
- **Balão:** sobrevoa devagar, revela o mapa e leva a equipe aonde não dá para ir a pé. Volta antes de a lenha acabar.
- **Teleférico:** duas estações ligadas por cabo. Cabines levam pessoas e carga por cima de rios e montanhas, e a câmera pode ir junto.
- **Animais lendários:** três por planeta, entre seis. Voltam quando a natureza melhora, são mansos e dão uma bênção a quem se aproxima em paz.
- **Rádio noturno:** com a Antena de rádio, gire o botão à noite. Quatro estações e uma história em sete partes.
- **Bandeira:** desenhada em uma grade de pontos, aparece no mastro, nos barcos, no balão, nos postos das ilhas e nos foguetes.
- **Planeta na tela inicial (só no aplicativo Android):** um widget mostra o planeta como está agora, quanto já foi restaurado e a missão atual. Coloque pelo menu do jogo ou segurando o dedo na tela inicial.

## Festas, céu, colônias, lua e fundo do mar

- **Festas das estações:** a primeira acontece no anoitecer seguinte à chegada do planeta a 50% de restauração; depois, uma a cada 30 dias, cada vez de uma estação. A vila se enfeita sozinha e todo mundo vai à praça. Você escolhe a mesa e a atração, e cada atração dá um bônus diferente. Com tempestade ou com o planeta abaixo de 50%, a festa espera.
- **Observatório:** uma vista do céu para girar e aproximar. Dá para batizar estrelas, a lua e o cometa, achar cinco constelações antigas e desenhar as suas. Os nomes aparecem no céu do jogo.
- **Cometa:** passa a cada seis dias, sempre de noite. Uma sonda lançada na janela certa traz gelo, cristal e poeira estelar.
- **Outras colônias:** com a Antena interplanetária você conversa com os outros três planetas, compra, vende, atende pedidos e recebe cargueiros. Se você joga mais de uma campanha, a colônia de lá é a sua outra partida.
- **Lua:** a Nave lunar leva duas pessoas. Elas andam aos pulos, mineram selenita, visitam um módulo antigo e olham o planeta de longe. O ar da base acaba, e quatro construções resolvem isso aos poucos.
- **Submarino:** sai do Porto para uma cidade afundada, naufrágios e uma fonte quente. A cada sala, ir mais fundo ou voltar com o que achou. Recifes replantados limpam a água e trazem peixes.
- **Salas seladas:** quatro por planeta, com duas portas cada e enigmas de energia, símbolos, espelhos e melodia. Contam quem viveu ali. O tempo para enquanto você pensa, e a ÍRIS ajuda.

## Gente, terreno, fósseis e cidade na lua

- **Personalidade e amizades:** cada pessoa tem dois traços, um gosto, uma implicância e um sonho. Quem convive e conversa vai de conhecido a inseparável, rende mais ao lado dos amigos e deixa pequenas histórias no diário.
- **Mestres e aprendizes:** quem chega ao nível 3 em uma habilidade ensina até duas pessoas. A aula rende prática, e a formatura deixa um talento para sempre.
- **Casamentos e aniversários:** cada pessoa faz aniversário a cada oito dias, com bolo se houver comida. Casais escolhem lugar e cores da cerimônia. Tudo vira página, com foto, no Álbum da família.
- **Ateliê de roupas:** trajes, chapéus e doze cores para cada pessoa. Alguns trajes ajudam no trabalho, no frio ou no calor.
- **Conselho dos moradores:** com cinco pessoas, uma assembleia a cada três dias propõe leis e obras e vota. Seguir ou contrariar a vila muda a confiança, que acelera ou atrasa o trabalho.
- **Guia de animais e plantas:** 24 páginas preenchidas com fotos suas. A foto vale de uma a três estrelas conforme a distância e o enquadramento, e cada capítulo completo dá um bônus.
- **Fósseis e viveiro:** seis espécies extintas, cada uma com três ossos. Escave, estude no Viveiro, leia as pistas, monte o ninho certo, crie o filhote e solte na natureza quando o planeta estiver pronto.
- **Polos norte e sul:** calotas de neve que encolhem quando o planeta esquenta demais. Faz frio, a neve atrasa os passos e chegar ao ponto exato rende uma estaca e uma história.
- **Moldar o terreno:** canal, lago, represa, cavar, elevar e aplainar. A água corre pela obra de verdade, irriga os campos próximos e fica no salvamento.
- **Jipe de exploração:** escolha a região, até quatro pessoas, os dias (um, dois ou quatro) e o que levar. No caminho a equipe pede decisões por rádio e volta com itens, ossos, peças de museu, machucados ou doenças.
- **Fontes termais e gêiseres:** a Casa de banho relaxa a equipe. A Usina de gêiser gera energia limpa, com um pico a cada jato.
- **Cidade na lua:** a Nave de cúpulas leva kits para oito terrenos: lares, jardins, praça, laboratório, fundição e farol. Quem mora lá pode formar família, e as crianças nascem lunares.

## Andar pela vila, gerações, resgate, gigante e asteroides

- **Andar pela vila:** caminhe no lugar de qualquer pessoa, com a câmera atrás dela. Dá para entrar nas construções (cada tipo tem o seu interior), conversar, colher, minerar, construir, apagar fogo, descansar e carregar coisas. O tempo corre e a vila continua trabalhando.
- **Avós e despedidas:** as pessoas envelhecem. A partir dos 60 anos trabalham com calma, contam histórias às crianças e ensinam melhor. A vida pode acabar pela idade, por ferimento, doença, fome, frio ou radiação. Em Vila, Gerações, você escolhe o ritmo: ninguém parte, vida longa ou vida comum. Quem parte ganha uma árvore no Bosque da memória, e quem fica herda um pouco do que ela sabia fazer.
- **Árvore da família:** mostra todas as gerações, com quem já partiu, e diz o parentesco entre duas pessoas.
- **Equipe de resgate:** o Posto de resgate treina de três a oito pessoas para incêndios, alagamentos, feridos graves e gente perdida em tempestade. Ferido em estado grave tem tempo contado para ser socorrido.
- **Cúpulas que se unem:** torres de proteção próximas formam uma cúpula só, sem emenda, que cresce e segura mais a cada torre. Com três, barra também a radiação solar. Ao posicionar uma torre, a prévia mostra a cúpula resultante e a área.
- **Língua antiga:** pedras escritas espalhadas pelo mundo. Copie, deduza as letras e leia textos que ensinam algo, dão materiais ou revelam onde está cada parte do gigante.
- **Baobá, o robô gigante:** encontre e traga as cinco partes, monte e acorde. Ele carrega 80 unidades por viagem, ajuda em obras e terraplenagem, semeia, apaga fogo e pode ser pilotado de dentro.
- **Mineração de asteroides:** a Nave Garra busca rochas no espaço e as estaciona em órbita, à vista de quem está no chão. Ela e até duas brocas mandam minério em cápsulas. Gelo pode ser derretido no céu e virar água do planeta. O irídio faz cinco peças com efeito permanente. De vez em quando um asteroide vem em rota de colisão: desvie, capture ou proteja com uma cúpula.

## Prefeitura, rios, passado e nave-mãe

- **Prefeitura:** com três adultos, a vila faz campanha e vota em quem lidera. São oito estilos, cada um com bônus, desvantagens, costume do dia e um decreto próprio, além da promessa de campanha. A aprovação muda a força dos efeitos, e vila descontente pede outra eleição.
- **Brigas e pazes:** desentendimentos nascem do jeito de cada pessoa. Ouça os dois lados, escolha a conversa e veja a amizade mudar.
- **Solo vivo:** cinco culturas para revezar nos campos, com composto, minhocas, fungos e palha. Terra cansada rende menos; terra viva, até 70% mais.
- **Manguezal:** o viveiro de mangue vira mata na costa, cria peixes e segura até 88% da cheia em volta.
- **Rios navegáveis:** canoas com corredeiras em que o desenho da água dá a pista, e balsa que recolhe carga pelas margens.
- **Lagos congelados:** no frio a água fecha, a vila patina e todos atravessam a pé.
- **Fenômenos raros:** chuva de meteoros com direito a pedido, arco-íris duplo e neblina, para ver e fotografar.
- **Olho da tempestade:** entre de balão, mantenha-se no canal calmo e volte com energia engarrafada. A tempestade enfraquece.
- **Sondas distantes:** o gigante gasoso Ourém e uma lua de gelo, em três etapas cada, com câmera, ouvido e coletor.
- **Prédios altos:** até três andares em casas, depósitos, oficinas, laboratórios e estufas.
- **Casas por dentro:** cores, pisos, móveis e quadros. Moradores têm gosto próprio, reagem e fazem pedidos.
- **Central de comando:** uma sala com telas que filmam a vila de verdade: pessoas, construções, mundo e avisos.
- **Óculos do passado:** veja cada ruína como era, em três momentos antes da queda, e reerga o lugar.
- **Biblioteca perdida:** livros em baús, salas seladas, no fundo do mar e no espaço. Cada livro restaurado ensina algo permanente.
- **Relógio de sol:** três fechaduras que só abrem quando a sombra chega ao desenho certo.
- **Nave-mãe abandonada:** nove salas para explorar a pé, no escuro, com lanterna. Células de energia abrem portas, um quadro religa a força e, na ponte, você decide se ela vira farol, material ou se segue viagem.

## Civilização

- **Guia inicial:** oito passos curtos no começo da partida (nove em Boreas-12), conferidos pelo estado real do jogo. Dá para dispensar e refazer em Como jogar.
- **Reforços:** Lia e Téo chegam em um módulo de descida. Cada pessoa precisa de uma cama, 10 de água e 10 de alimento.
- **Famílias:** duas pessoas adultas sem parentesco formam uma família e podem ter filhos. O limite é de 50 pessoas.
- **Crescimento:** bebê, criança (15 min), adolescente (45 min) e adulto (1 h 20 min), cada fase com seu próprio modelo. Bebês e crianças brincam e catam coisas pequenas; adolescentes fazem o que é leve; adultos fazem tudo.
- **Doenças:** quatro, cada uma ligada a um problema do planeta. No Laboratório médico a equipe estuda a doença e produz a vacina.
- **Imunidade herdada:** 40% de chance se um dos pais é imune, 80% se os dois são.
- **Vida selvagem:** insetos, flores, borboletas, aves, peixes e sapos voltam conforme o ambiente melhora, e cada um ajuda a colônia.

O jogo salva sozinho a cada minuto, por campanha, no navegador. O menu também copia e importa o salvamento como texto.

## Organização

| Pasta | Conteúdo |
| --- | --- |
| `src/core` | matemática, sorteio com semente, barramento de eventos |
| `src/data` | recursos, construções, receitas, tecnologias, indicadores e campanhas (só dados) |
| `src/sim` | simulação pura, sem nada visual: tarefas, produção, energia, logística, ambiente, eventos, missões, população, saúde |
| `src/render` | Three.js: planeta, água, vegetação, modelos, efeitos, câmera |
| `src/game` | controle da partida, entrada, salvamento e guia inicial |
| `src/audio` | música e efeitos gerados por código |
| `src/ui` | interface em Preact |
| `android` | casca do aplicativo Android, ícone e script que gera o APK |
| `tests` | testes e um robô que joga as quatro campanhas até o fim |

Para criar conteúdo novo, edite `src/data`. Uma construção, receita, tecnologia ou missão nova não exige mudar a simulação.

## Verificar

```bash
npm run typecheck
npm test
npm run simulate
```
