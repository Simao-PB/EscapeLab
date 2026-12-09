# Escape Lab

Jogo de plataformas 2D feito com **Three.js** e o motor de física **Rapier**, para a
disciplina de Desenvolvimento de Jogos Web e Móveis (Universidade da Beira Interior).

Um robô está preso num laboratório e tem de escapar: recolher energias, ativar
terminais de segurança, evitar lasers e poços de ácido, derrotar o boss de cada
nível e sair pela porta.

## Como jogar

| Tecla | Ação |
|---|---|
| A / D ou ⬅️ ➡️ | Mover |
| W, Espaço ou ⬆️ | Saltar |
| E ou clique do rato | Disparar |
| F | Ativar terminal |
| M ou botão 🔊 | Ligar/desligar o som |

**Objetivos de cada nível**

1. Recolher todas as energias ⚡ e ativar os 3 terminais 🖥️.
2. A barreira vermelha abre — entrar na arena e derrotar o boss.
3. A porta de saída abre — chegar até ela.

O jogador tem 3 vidas (recupera-as todas ao entrar na arena do boss).
O Nível 2 só fica desbloqueado depois de concluir o Nível 1.

## Níveis

- **Nível 1 — Laboratório:** robôs terrestres, lasers, plataformas móveis e o boss
  **Sentinela X-01**, que dispara contra o jogador.
- **Nível 2 — Reator:** poços de ácido, drones que voam e disparam, e o boss
  **Drone-Mãe**, que lança drones e larga bombas.

## Som

Os sons e a música estão em `public/assets/audio/` e são tocados por
`src/Scripts/AudioManager.js` (Web Audio API). Os níveis têm música de fundo,
que muda para a música do boss na arena; no Game Over toca o som de derrota. Origem dos sons: ver `ASSETS_LICENCAS.txt`.

## Executar o projeto

```bash
npm install
npm run dev
```

Build para publicar num servidor (o conteúdo da pasta `dist` é o que vai para o servidor):

```bash
npm run build
```

## Organização do código

```
src/
├── main.js            Escolhe o nível a carregar
├── style.css          HUD, menus e ecrãs
├── Scenes/            Menu, Nível 1, Nível 2, Game Over e ecrã final
├── Nivel/             Código partilhado pelos níveis (motor, cenário,
│                      câmara, energias, terminais, lasers, arena, ciclo do jogo)
├── Scripts/           Jogador, disparos, vidas (GameManager) e progresso
├── Prefabs/           Inimigos, drones, bosses, plataformas, energias, lasers...
└── Animation/         Animações do jogador (Idle, Run, Jump, Shoot, Dead...)
```

Os ficheiros `src/Scenes/Level1.js` e `src/Scenes/Level2.js` só descrevem o que existe
em cada nível (plataformas, inimigos, lasers...). O funcionamento está em `src/Nivel/`.

## Assets e referências

- Origem e licença das imagens: [`ASSETS_LICENCAS.txt`](ASSETS_LICENCAS.txt)
- Tutoriais e documentação consultados: [`REFERENCIAS.txt`](REFERENCIAS.txt)

## Autor

Simão Barroso — 3.º ano, Informática Web, Móvel e na Nuvem — UBI
