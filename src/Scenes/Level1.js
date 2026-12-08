import Enemy from '../Prefabs/Enemy.js';
import Boss from '../Prefabs/Boss.js';

import { criarNivel } from '../Nivel/Nivel.js';
import { criarOverlay } from '../Nivel/Utilitarios.js';
import { mostrarMenuInicial } from './MenuScene.js';
import { desbloquearNivel2 } from '../Scripts/Progresso.js';

// ========================================
// NÍVEL 1 - LABORATÓRIO
// ----------------------------------------
// Este ficheiro só diz O QUE existe no nível
// (plataformas, inimigos, lasers, boss...).
// Como tudo funciona está em src/Nivel/.
// ========================================

const nivel = await criarNivel({

    nome: 'Nível 1 - Laboratório',

    // Música de fundo (ver Scripts/AudioManager.js)
    musica: 'nivel1',

    // Cor por trás da imagem de fundo
    corFundo: 0x101827,

    // Onde começa/acaba o nível e a arena do boss
    limites: {
        inicio: -9,
        fim: 70,
        inicioArena: 50,
        xBarreira: 49.5
    },

    // Chão inteiro (sem poços)
    chao: {
        cor: 0x34445e,
        corLinha: 0x00e5ff
    },

    // [x, y, largura]
    plataformas: [
        [-4, -2, 2.8],
        [0, -0.5, 3],
        [4, 1, 2.5],
        [10, -2, 3],
        [14, -1.1, 2.7],
        [18, 0, 2.8],
        [29, -0.9, 2.6],
        [39, -1.1, 2.6],
        [44, 0, 3],

        // Arena do boss
        [55, -2, 2.4],
        [60.5, -0.5, 2.6],
        [65.5, -2, 2.4]
    ],

    // [x, y, largura, amplitude, velocidade, eixo]
    plataformasMoveis: [
        [24, -2, 3, 0.9, 1.2, 'vertical'],
        [34, -2, 3, 1.4, 1.2, 'horizontal']
    ],

    // [x, y]
    energias: [
        [-4, -1.4],
        [0, 0.1],
        [4, 1.6],
        [10, -1.4],
        [18, 0.6],
        [29, -0.3],
        [44, 0.6]
    ],

    terminais: [
        { x: 11, nome: 'Terminal 1' },
        { x: 26, nome: 'Terminal 2' },
        { x: 43, nome: 'Terminal 3' }
    ],

    // x de cada checkpoint (o último fica dentro da arena)
    checkpoints: [16, 32, 52],

    // [x, y, altura, atraso]; ligados 2 s em cada 3 s
    lasers: {
        lista: [
            [8, -3.0, 1.6],
            [22, -3.0, 1.6, 1],
            [41, -3.0, 1.6, 2]
        ],
        ciclo: 3,
        ligado: 2
    },

    portaX: 68,

    mensagemBoss: '💀 DERROTA O SENTINELA X-01',

    // (cena, x, y, distância de patrulha, vida)
    criarInimigos: (cena) => [
        new Enemy(cena, 3, -3.3, 1.8, 2),
        new Enemy(cena, 13, -3.3, 1.5, 3),
        new Enemy(cena, 27, -3.3, 1.7, 3),
        new Enemy(cena, 37, -3.3, 1.4, 4)
    ],

    criarBoss: (cena, { yChao, inicioArena, fim }) => new Boss(
        cena,
        64,
        yChao,
        inicioArena,
        fim - 1.5
    ),

    aoConcluir: mostrarFimNivel1
});

// ========================================
// ECRÃ DE FIM DO NÍVEL 1
// ========================================

function mostrarFimNivel1({ energias, terminais }) {

    // O Nível 2 fica desbloqueado no menu
    desbloquearNivel2();

    criarOverlay(
        'nivel-concluido-overlay',
        '#00ffab',
        `
            <h1 style="color:#00ffab">NÍVEL 1 CONCLUÍDO!</h1>

            <p>Passaste o laboratório! O Nível 2 está desbloqueado.</p>

            <p>
                ⚡ ${energias}/${energias} energias
                · ✓ ${terminais}/${terminais} terminais
                · 💀 Boss derrotado
            </p>

            <button id="proximo-nivel" class="botao-ecran-jogo">
                PRÓXIMO NÍVEL ▶
            </button>

            <button
                id="voltar-menu-vitoria"
                class="botao-ecran-jogo botao-secundario"
            >
                ← VOLTAR AO MENU
            </button>
        `
    );

    document.getElementById('proximo-nivel')
        .addEventListener('click', () => {
            window.location.assign(window.location.pathname + '?nivel=2');
        });

    document.getElementById('voltar-menu-vitoria')
        .addEventListener('click', () => {
            window.location.assign(window.location.pathname);
        });
}

// ========================================
// ECRÃ "COMO JOGAR" (controlos e objetivos)
// ========================================

function mostrarComoJogar() {

    const overlay = criarOverlay(
        'nivel1-intro-overlay',
        '#00d9ff',
        `
            <h1 style="color:#00d9ff">NÍVEL 1 — LABORATÓRIO</h1>

            <p>O robô está preso no laboratório. Ajuda-o a escapar!</p>

            <p style="text-align:left">
                <strong>Objetivos</strong><br>
                ⚡ Recolhe as 7 energias<br>
                🖥️ Ativa os 3 terminais<br>
                🔓 A barreira vermelha abre: derrota o SENTINELA X-01<br>
                🚪 Sai pela porta no fim da arena
            </p>

            <p style="text-align:left">
                <strong>Controlos</strong><br>
                ⬅️ ➡️ &nbsp;A / D ou setas — mover<br>
                ⬆️ &nbsp;W, Espaço ou seta para cima — saltar<br>
                🔫 &nbsp;E ou clique do rato — disparar<br>
                🖥️ &nbsp;F — ativar terminal<br>
                🔊 &nbsp;M — ligar/desligar o som
            </p>

            <p style="text-align:left">
                ❤️ Tens 3 vidas. Cuidado com os lasers vermelhos e os robôs!
            </p>

            <button id="comecar-nivel1" class="botao-ecran-jogo">
                ▶ COMEÇAR
            </button>
        `
    );

    document.getElementById('comecar-nivel1')
        .addEventListener('click', () => {
            overlay.remove();
            nivel.comecar();
        });
}

// ========================================
// MENU INICIAL OU RECOMEÇAR NÍVEL
// ========================================

const parametros = new URLSearchParams(window.location.search);

if (parametros.get('reiniciar') === '1') {

    // Limpar o parâmetro e entrar diretamente no Nível 1
    window.history.replaceState(null, '', window.location.pathname);

    nivel.comecar();

} else {

    mostrarMenuInicial(
        // Antes de jogar, mostrar os controlos e objetivos
        () => mostrarComoJogar(),

        // O Nível 2 é carregado numa página nova
        () => window.location.assign(window.location.pathname + '?nivel=2')
    );
}

// Acesso para depuração na consola do browser (F12)
window.nivel = nivel;
