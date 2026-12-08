import Enemy from '../Prefabs/Enemy.js';
import Drone from '../Prefabs/Drone.js';
import DroneBoss from '../Prefabs/DroneBoss.js';

import { criarNivel } from '../Nivel/Nivel.js';
import { criarOverlay } from '../Nivel/Utilitarios.js';
import { mostrarEcraFinal } from './VictoryScene.js';

// ========================================
// NÍVEL 2 - REATOR
// ----------------------------------------
// Novidades em relação ao Nível 1:
//   - Poços de ácido no chão (cair = perder vida)
//   - Drones que voam e disparam contra o jogador
//   - Inimigos com mais vida
//   - Boss final: DRONE-MÃE (lança drones e larga bombas)
//
// Este ficheiro só diz O QUE existe no nível.
// Como tudo funciona está em src/Nivel/.
// ========================================

const nivel = await criarNivel({

    nome: 'Nível 2 - Reator',

    // Música de fundo (ver Scripts/AudioManager.js)
    musica: 'nivel2',

    corFundo: 0x1a0d12,

    // Tingir a imagem de fundo de vermelho (alerta no reator)
    tintaFundo: 0xff9c8c,

    limites: {
        inicio: -9,
        fim: 80,
        inicioArena: 60,
        xBarreira: 59.5
    },

    // Troços de chão [início, fim]. Os espaços entre eles são poços de ácido.
    chao: {
        segmentos: [
            [-9, 6],
            [9, 20],
            [25, 40],
            [44, 80]
        ],
        cor: 0x3e2f45,
        corLinha: 0xff6a3d
    },

    // [x, y, largura]
    plataformas: [
        [-2, -2, 2.6],
        [12, -2, 2.6],
        [15.5, -0.5, 2.6],
        [30, -2, 2.6],
        [33.5, -0.5, 2.6],
        [48, -2, 2.6],
        [51.5, -0.6, 2.6],

        // Arena do boss
        [65, -2, 2.4],
        [70, -0.5, 2.6],
        [75, -2, 2.4]
    ],

    // [x, y, largura, amplitude, velocidade, eixo]
    plataformasMoveis: [
        // Atravessa o poço grande (20 -> 25)
        [22.5, -3.0, 2.4, 1.1, 1.2, 'horizontal'],

        // Sobe e desce no poço (40 -> 44)
        [42, -2.6, 2, 0.7, 1.5, 'vertical']
    ],

    // [x, y]
    energias: [
        [-2, -1.4],
        [7.5, -1.6],    // por cima do primeiro poço
        [15.5, 0.1],
        [22.5, -0.8],   // por cima da plataforma móvel
        [33.5, 0.1],
        [51.5, 0]
    ],

    terminais: [
        { x: 3, nome: 'Terminal A' },
        { x: 28, nome: 'Terminal B' },
        { x: 54, nome: 'Terminal C' }
    ],

    checkpoints: [18, 38, 62],

    // [x, y, altura, atraso]; ligados 1.7 s em cada 2.5 s (mais tempo que no Nível 1)
    lasers: {
        lista: [
            [10.5, -3.0, 1.6],
            [34.6, -3.0, 1.6, 1],
            [46, -3.0, 1.6, 2],
            [57, -3.0, 1.6, 0.5]
        ],
        ciclo: 2.5,
        ligado: 1.7
    },

    portaX: 78,

    mensagemBoss: '🛸 DERROTA A DRONE-MÃE',

    // (cena, x, y, distância de patrulha, vida)
    criarInimigos: (cena) => [
        new Enemy(cena, 16, -3.3, 1.5, 3),
        new Enemy(cena, 31, -3.3, 2, 4),
        new Enemy(cena, 37, -3.3, 1.2, 4),
        new Enemy(cena, 51, -3.3, 1.8, 5)
    ],

    // (cena, x, y, distância de patrulha, vida)
    criarVoadores: (cena) => [
        new Drone(cena, 4, -1.2, 2.5, 2),
        new Drone(cena, 27, -1.0, 2.5, 3),
        new Drone(cena, 46, -1.0, 2, 3),
        new Drone(cena, 55, -0.5, 2, 3)
    ],

    // Boss final: drone gigante que controla os drones
    criarBoss: (cena, { yChao, inicioArena, fim }) => new DroneBoss(
        cena,
        72,
        yChao,
        inicioArena,
        fim - 3,
        {
            nome: 'DRONE-MÃE',
            vidaMaxima: 25,
            maxDrones: 2,
            maxDronesFase2: 3
        }
    ),

    // Último nível: ecrã final do jogo (Scenes/VictoryScene.js)
    aoConcluir: ({ nomeBoss }) => mostrarEcraFinal({
        bossNivel1: 'SENTINELA X-01',
        bossNivel2: nomeBoss
    })
});

// ========================================
// ECRÃ DE APRESENTAÇÃO COM OS OBJETIVOS
// ========================================

function mostrarIntroducao() {

    const overlay = criarOverlay(
        'nivel2-intro-overlay',
        '#ff6a3d',
        `
            <h1 style="color:#ff6a3d">NÍVEL 2 — REATOR</h1>

            <p>O reator está instável. Chega à saída!</p>

            <p style="text-align:left">
                ⚡ Recolhe as 6 energias<br>
                🖥️ Ativa os 3 terminais (F)<br>
                🛸 Derrota a DRONE-MÃE e os drones dela<br>
                ☣️ Cuidado com os poços de ácido e os drones!
            </p>

            <p style="text-align:left; font-size:14px; color:#c8d5e8">
                Controlos: A/D ou setas — mover · W/Espaço — saltar ·
                E/clique — disparar · F — ativar terminal · M — som
            </p>

            <button id="comecar-nivel2" class="botao-ecran-jogo">
                ▶ COMEÇAR
            </button>
        `
    );

    document.getElementById('comecar-nivel2')
        .addEventListener('click', () => {
            overlay.remove();
            nivel.comecar();
        });
}

// ========================================
// INÍCIO DO NÍVEL
// ========================================

const parametros = new URLSearchParams(window.location.search);

if (parametros.get('reiniciar') === '1') {

    // Limpar o parâmetro, mas continuar no Nível 2
    window.history.replaceState(null, '', window.location.pathname + '?nivel=2');

    nivel.comecar();

} else {

    mostrarIntroducao();
}

// Acesso para depuração na consola do browser (F12)
window.nivel = nivel;
