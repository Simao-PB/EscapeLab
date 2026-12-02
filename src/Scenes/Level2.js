import * as THREE from 'three';
import RAPIER from '@dimforge/rapier2d-compat';

import Player from '../Scripts/Player.js';
import BulletManager from '../Scripts/BulletManager.js';
import GameManager from '../Scripts/GameManager.js';
import Enemy from '../Prefabs/Enemy.js';
import Drone from '../Prefabs/Drone.js';
import DroneBoss from '../Prefabs/DroneBoss.js';
import Checkpoint from '../Prefabs/Checkpoint.js';
import MovingPlatform from '../Prefabs/MovingPlatform.js';
import SecurityTerminal from '../Prefabs/SecurityTerminal.js';

// ========================================
// NÍVEL 2 - REATOR
// ----------------------------------------
// Novidades em relação ao Nível 1:
//   - Poços de ácido no chão (cair = perder vida)
//   - Drones que voam e disparam contra o jogador
//   - Inimigos com mais vida
//   - Boss final: DRONE-MÃE (lança drones, bombas e mergulha)
// ========================================

// ========================================
// 1. CONFIGURAÇÃO E MOTOR
// ========================================

const INICIO_NIVEL = -9;
const FIM_NIVEL = 80;
const INICIO_ARENA = 60;
const X_BARREIRA = 59.5;
const PASSO_FISICA = 1 / 60;
const Y_CHAO = -3.8;

// Abaixo desta altura o jogador caiu num poço
const Y_QUEDA = -5.2;

await RAPIER.init();

const mundo = new RAPIER.World({
    x: 0,
    y: -19
});

mundo.timestep = PASSO_FISICA;

const cena = new THREE.Scene();
cena.background = new THREE.Color(0x1a0d12);

const camera = new THREE.OrthographicCamera(
    -9, 9, 5, -5, 0.1, 100
);

camera.position.set(0, 0, 10);

const renderer = new THREE.WebGLRenderer({
    antialias: true
});

renderer.setPixelRatio(
    Math.min(window.devicePixelRatio, 2)
);

const elementoJogo = document.getElementById('game');

if (!elementoJogo) {
    throw new Error(
        'Falta o elemento #game no index.html'
    );
}

elementoJogo.appendChild(renderer.domElement);

// Título do nível no HUD
const subtituloHUD = document.querySelector('#hud p');

if (subtituloHUD) {
    subtituloHUD.textContent = 'Nível 2 - Reator';
}

const loader = new THREE.TextureLoader();

// ========================================
// 2. FUNÇÕES AUXILIARES
// ========================================

function carregarTextura(caminho) {

    const textura = loader.load(
        caminho,
        undefined,
        undefined,
        (erro) => {
            console.error(
                `Não foi possível carregar: ${caminho}`,
                erro
            );
        }
    );

    textura.colorSpace = THREE.SRGBColorSpace;

    return textura;
}

function criarRetangulo(
    x, y, largura, altura, cor, z = 0, opacidade = 1
) {

    const objeto = new THREE.Mesh(
        new THREE.PlaneGeometry(largura, altura),
        new THREE.MeshBasicMaterial({
            color: cor,
            transparent: opacidade < 1,
            opacity: opacidade
        })
    );

    objeto.position.set(x, y, z);

    cena.add(objeto);

    return objeto;
}

function criarColisorEstatico(
    x, y, largura, altura
) {

    return mundo.createCollider(
        RAPIER.ColliderDesc
            .cuboid(largura / 2, altura / 2)
            .setTranslation(x, y)
    );
}

function criarHUD(id, conteudo) {

    let elemento = document.getElementById(id);

    if (!elemento) {
        elemento = document.createElement('div');
        elemento.id = id;
        document.body.appendChild(elemento);
    }

    elemento.textContent = conteudo;

    return elemento;
}

// ========================================
// 3. FUNDO (laboratório em alerta vermelho)
// ========================================

const materialFundo = new THREE.MeshBasicMaterial({
    map: carregarTextura(
        '/assets/images/background_lab.jpg'
    ),
    // Tingir a imagem de vermelho (zona do reator)
    color: 0xff9c8c,
    depthWrite: false
});

const alturaFundo = 12;
const larguraFundo = alturaFundo * (2048 / 1143);

for (
    let x = INICIO_NIVEL;
    x < FIM_NIVEL;
    x += larguraFundo
) {

    const fundo = new THREE.Mesh(
        new THREE.PlaneGeometry(
            larguraFundo + 0.02,
            alturaFundo
        ),
        materialFundo
    );

    fundo.position.set(
        x + larguraFundo / 2,
        -0.7,
        -5
    );

    cena.add(fundo);
}

// ========================================
// 4. CHÃO COM POÇOS DE ÁCIDO
// ========================================

// Troços de chão [início, fim]. Os espaços entre eles são poços.
const segmentosChao = [
    [INICIO_NIVEL, 6],
    [9, 20],
    [25, 40],
    [44, FIM_NIVEL]
];

for (const [inicio, fim] of segmentosChao) {

    const largura = fim - inicio;
    const centro = (inicio + fim) / 2;

    criarRetangulo(centro, -4.3, largura, 1, 0x3e2f45, 0.05);
    criarRetangulo(centro, Y_CHAO, largura, 0.07, 0xff6a3d, 0.1);

    criarColisorEstatico(centro, -4.3, largura, 1);
}

// Ácido nos espaços entre os troços
const materiaisAcido = [];

for (let i = 0; i < segmentosChao.length - 1; i++) {

    const inicio = segmentosChao[i][1];
    const fim = segmentosChao[i + 1][0];

    const largura = fim - inicio;
    const centro = (inicio + fim) / 2;

    const acido = criarRetangulo(
        centro, -4.6, largura, 1.4, 0x1c8f35, 0.05, 0.8
    );

    const superficie = criarRetangulo(
        centro, -3.95, largura, 0.1, 0x8dff7a, 0.06, 0.9
    );

    materiaisAcido.push(acido.material, superficie.material);
}

function atualizarAcido(tempo) {

    for (const material of materiaisAcido) {
        material.opacity = 0.7 + Math.sin(tempo * 4) * 0.15;
    }
}

// Paredes nas pontas do nível
criarColisorEstatico(INICIO_NIVEL - 0.15, 0, 0.3, 12);
criarColisorEstatico(FIM_NIVEL + 0.15, 0, 0.3, 12);

// ========================================
// 5. PLATAFORMAS ESTÁTICAS
// ========================================

const materialPlataforma = new THREE.MeshBasicMaterial({
    map: carregarTextura(
        '/assets/images/platform_lab.png'
    ),
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide
});

function criarPlataforma(x, y, largura) {

    const alturaCollider = 0.35;
    const alturaVisual = largura * 0.30;
    const ajusteVertical = 0.35;

    const objeto = new THREE.Mesh(
        new THREE.PlaneGeometry(
            largura,
            alturaVisual
        ),
        materialPlataforma
    );

    objeto.position.set(
        x,
        y + alturaCollider / 2 -
            alturaVisual / 2 +
            ajusteVertical,
        0.3
    );

    cena.add(objeto);

    criarColisorEstatico(
        x,
        y,
        largura,
        alturaCollider
    );
}

// [x, y, largura]
const plataformas = [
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
];

plataformas.forEach(([x, y, largura]) => {
    criarPlataforma(x, y, largura);
});

// ========================================
// 6. PLATAFORMAS MÓVEIS (por cima dos poços)
// ========================================

const plataformasMoveis = [

    // Atravessa o poço grande (20 -> 25)
    new MovingPlatform(
        cena,
        mundo,
        materialPlataforma,
        22.5,
        -3.0,
        2.4,
        1.1,
        1.2,
        'horizontal'
    ),

    // Sobe e desce no poço (40 -> 44)
    new MovingPlatform(
        cena,
        mundo,
        materialPlataforma,
        42,
        -2.6,
        2,
        0.7,
        1.5,
        'vertical'
    )
];

// ========================================
// 7. JOGADOR, INIMIGOS, DRONES E BOSS
// ========================================

const player = new Player(cena, mundo);

const bulletManager = new BulletManager(cena);

// (x, y, distância de patrulha, vida)
const inimigos = [
    new Enemy(cena, 16, -3.3, 1.5, 3),
    new Enemy(cena, 31, -3.3, 2, 4),
    new Enemy(cena, 37, -3.3, 1.2, 4),
    new Enemy(cena, 51, -3.3, 1.8, 5)
];

// (x, y, distância de patrulha, vida)
const drones = [
    new Drone(cena, 4, -1.2, 2.5, 2),
    new Drone(cena, 27, -1.0, 2.5, 3),
    new Drone(cena, 46, -1.0, 2, 3),
    new Drone(cena, 55, -0.5, 2, 3)
];

// Boss final: nave que controla os drones
const boss = new DroneBoss(
    cena,
    72,
    Y_CHAO,
    INICIO_ARENA,
    FIM_NIVEL - 3,
    {
        nome: 'DRONE-MÃE',
        vidaMaxima: 25,
        maxDrones: 2,
        maxDronesFase2: 3
    }
);

// Tudo o que pode levar tiros / magoar por contacto
const alvos = [...inimigos, ...drones, boss];

// Os drones lançados pelo boss passam a contar como inimigos
boss.aoCriarDrone = (drone) => {
    drones.push(drone);
    alvos.push(drone);
};

const gameManager = new GameManager(
    player,
    alvos
);

let jogoIniciado = false;

// ========================================
// 8. TERMINAIS DE SEGURANÇA
// ========================================

const terminais = [
    new SecurityTerminal(cena, 3, Y_CHAO, 'Terminal A'),
    new SecurityTerminal(cena, 28, Y_CHAO, 'Terminal B'),
    new SecurityTerminal(cena, 54, Y_CHAO, 'Terminal C')
];

const hudTerminais = criarHUD(
    'terminais-hud',
    `TERMINAIS: 0/${terminais.length}`
);

const mensagemTerminal = criarHUD(
    'mensagem-terminal',
    ''
);

mensagemTerminal.style.display = 'none';

function todosTerminaisAtivos() {
    return terminais.every(
        terminal => terminal.ativado
    );
}

function terminalPorAtivarPerto() {

    const posicao =
        player.corpoFisico.translation();

    return terminais.find(
        terminal =>
            !terminal.ativado &&
            terminal.estaPerto(posicao)
    );
}

function atualizarMensagemTerminal() {

    const terminal = terminalPorAtivarPerto();

    mensagemTerminal.style.display =
        terminal ? 'block' : 'none';

    if (terminal) {
        mensagemTerminal.textContent =
            `Pressiona F para ativar ${terminal.nome}`;
    }
}

window.addEventListener('keydown', (evento) => {

    if (
        !jogoIniciado ||
        gameManager.terminou ||
        evento.repeat ||
        evento.code !== 'KeyF'
    ) {
        return;
    }

    const terminal = terminalPorAtivarPerto();

    if (!terminal || !terminal.ativar()) {
        return;
    }

    const ativos = terminais.filter(
        item => item.ativado
    ).length;

    hudTerminais.textContent =
        `TERMINAIS: ${ativos}/${terminais.length}`;

    atualizarMensagemTerminal();
});

// ========================================
// 9. CHECKPOINTS E RESPAWN
// ========================================

const checkpoints = [
    new Checkpoint(cena, 18, Y_CHAO),
    new Checkpoint(cena, 38, Y_CHAO),
    new Checkpoint(cena, 62, Y_CHAO)
];

let pontoRespawn = {
    x: -7,
    y: -3.2
};

function atualizarCheckpoints() {

    const posicao =
        player.corpoFisico.translation();

    for (const checkpoint of checkpoints) {

        if (checkpoint.verificarAtivacao(posicao)) {

            pontoRespawn = {
                x: checkpoint.x,
                y: -3.2
            };
        }
    }
}

function reaparecerNoCheckpoint() {

    player.corpoFisico.setTranslation(
        pontoRespawn,
        true
    );

    player.corpoFisico.setLinvel(
        { x: 0, y: 0 },
        true
    );

    player.atualizarVisual(0);

    // Limpar ataques que estavam no ecrã
    boss.reiniciarAtaques();

    for (const drone of drones) {
        drone.limparProjeteis();
    }

    atualizarCamera(1);
}

// Cair num poço de ácido
function verificarQueda() {

    const posicao =
        player.corpoFisico.translation();

    if (posicao.y > Y_QUEDA) {
        return;
    }

    gameManager.receberDano();

    if (!gameManager.terminou) {
        reaparecerNoCheckpoint();
    }
}

// ========================================
// 10. LASERS DE SEGURANÇA
// ========================================

function criarLaser(x, y, altura, atraso = 0) {

    const objeto = new THREE.Mesh(
        new THREE.PlaneGeometry(
            0.15,
            altura
        ),
        new THREE.MeshBasicMaterial({
            color: 0xff304f,
            transparent: true,
            opacity: 0.85,
            depthWrite: false
        })
    );

    objeto.position.set(x, y, 0.9);

    cena.add(objeto);

    return {
        x,
        y,
        altura,
        atraso,
        objeto
    };
}

const lasers = [
    criarLaser(10.5, -3.0, 1.6),
    criarLaser(34.6, -3.0, 1.6, 1),
    criarLaser(46, -3.0, 1.6, 2),
    criarLaser(57, -3.0, 1.6, 0.5)
];

function atualizarLasers(tempo) {

    const posicao =
        player.corpoFisico.translation();

    for (const laser of lasers) {

        // No Nível 2 os lasers ficam ligados mais tempo
        const ligado =
            (tempo + laser.atraso) % 2.5 < 1.7;

        laser.objeto.visible = ligado;

        if (!ligado) {
            continue;
        }

        const pertoX =
            Math.abs(posicao.x - laser.x) < 0.55;

        const pertoY =
            Math.abs(posicao.y - laser.y) <
            0.55 + laser.altura / 2;

        if (pertoX && pertoY) {
            gameManager.receberDano();
        }
    }
}

// ========================================
// 11. ENERGIAS
// ========================================

function criarEnergia(x, y) {

    const grupo = new THREE.Group();

    const brilho = new THREE.Mesh(
        new THREE.RingGeometry(
            0.25, 0.32, 32
        ),
        new THREE.MeshBasicMaterial({
            color: 0xfff3a0,
            transparent: true,
            opacity: 0.65,
            side: THREE.DoubleSide
        })
    );

    const nucleo = new THREE.Mesh(
        new THREE.CircleGeometry(0.22, 32),
        new THREE.MeshBasicMaterial({
            color: 0xffd447
        })
    );

    nucleo.position.z = 0.01;

    grupo.add(brilho, nucleo);
    grupo.position.set(x, y, 0.5);

    cena.add(grupo);

    return {
        x,
        y,
        grupo,
        recolhida: false
    };
}

const energias = [
    [-2, -1.4],
    [7.5, -1.6],    // por cima do primeiro poço
    [15.5, 0.1],
    [22.5, -0.8],   // por cima da plataforma móvel
    [33.5, 0.1],
    [51.5, 0]
].map(([x, y]) => criarEnergia(x, y));

let energiasRecolhidas = 0;

const totalEnergias = energias.length;

const hudEnergia = criarHUD(
    'energia-hud',
    `⚡ ENERGIA: 0/${totalEnergias}`
);

function atualizarEnergias(
    tempo,
    posicaoJogador
) {

    for (const energia of energias) {

        if (energia.recolhida) {
            continue;
        }

        energia.grupo.position.y =
            energia.y +
            Math.sin(tempo * 3 + energia.x) * 0.12;

        energia.grupo.rotation.z += 0.01;

        const pertoX =
            Math.abs(
                posicaoJogador.x - energia.x
            ) < 0.65;

        const pertoY =
            Math.abs(
                posicaoJogador.y -
                energia.grupo.position.y
            ) < 0.75;

        if (!pertoX || !pertoY) {
            continue;
        }

        energia.recolhida = true;

        cena.remove(energia.grupo);

        energia.grupo.traverse(objeto => {

            if (objeto.isMesh) {
                objeto.geometry.dispose();
                objeto.material.dispose();
            }
        });

        energiasRecolhidas++;

        hudEnergia.textContent =
            `⚡ ENERGIA: ${energiasRecolhidas}/${totalEnergias}`;
    }
}

// ========================================
// 12. PORTA DE SAÍDA
// ========================================

const portaX = 78;
const portaY = -2.9;

let portaDesbloqueada = false;

const texturaPortaFechada = carregarTextura(
    '/assets/images/door_locked.png'
);

const texturaPortaAberta = carregarTextura(
    '/assets/images/door_unlocked.png'
);

const materialPorta = new THREE.MeshBasicMaterial({
    map: texturaPortaFechada,
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide
});

const alturaPorta = 2;

const objetoPorta = new THREE.Mesh(
    new THREE.PlaneGeometry(
        2,
        alturaPorta
    ),
    materialPorta
);

objetoPorta.position.set(
    portaX,
    Y_CHAO + alturaPorta / 2,
    0.25
);

cena.add(objetoPorta);

const estadoPorta = criarHUD(
    'estado-porta',
    '🔒 SAÍDA BLOQUEADA'
);

// ========================================
// 12.1 BARREIRA DE ENERGIA E ARENA DO BOSS
// ========================================

const materialBarreira = new THREE.MeshBasicMaterial({
    color: 0xff304f,
    transparent: true,
    opacity: 0.55,
    depthWrite: false
});

const objetoBarreira = new THREE.Mesh(
    new THREE.PlaneGeometry(0.35, 8),
    materialBarreira
);

objetoBarreira.position.set(X_BARREIRA, 0.2, 0.9);

cena.add(objetoBarreira);

let colisorBarreira = criarColisorEstatico(
    X_BARREIRA, 0, 0.35, 12
);

let barreiraAberta = false;
let arenaFechada = false;

function abrirBarreira() {

    barreiraAberta = true;

    mundo.removeCollider(colisorBarreira, true);
    colisorBarreira = null;

    objetoBarreira.visible = false;

    estadoPorta.textContent =
        '⚠️ BARREIRA ABERTA - ENFRENTA O BOSS';
}

function fecharArena() {

    arenaFechada = true;

    // A barreira volta a fechar atrás do jogador
    colisorBarreira = criarColisorEstatico(
        X_BARREIRA, 0, 0.35, 12
    );

    objetoBarreira.visible = true;

    // Garantir que o respawn é dentro da arena
    const checkpointArena = checkpoints[checkpoints.length - 1];
    checkpointArena.ativar();

    pontoRespawn = {
        x: checkpointArena.x,
        y: -3.2
    };

    estadoPorta.textContent = `🛸 DERROTA A ${boss.nome}`;

    boss.ativar();
}

function verificarEntradaArena(posicao) {

    if (
        barreiraAberta &&
        !arenaFechada &&
        posicao.x > INICIO_ARENA + 3
    ) {
        fecharArena();
    }
}

function atualizarBarreira(tempo) {

    if (objetoBarreira.visible) {
        materialBarreira.opacity =
            0.4 + Math.sin(tempo * 8) * 0.2;
    }
}

boss.aoSerDerrotado = () => {

    portaDesbloqueada = true;

    materialPorta.map = texturaPortaAberta;
    materialPorta.needsUpdate = true;

    estadoPorta.textContent =
        '🔓 SAÍDA DESBLOQUEADA';
};

function verificarObjetivos() {

    if (barreiraAberta) {
        return;
    }

    if (
        energiasRecolhidas !== totalEnergias ||
        !todosTerminaisAtivos()
    ) {
        return;
    }

    abrirBarreira();
}

// ========================================
// 13. ECRÃS DO NÍVEL
// ========================================

function criarOverlay(id, corBorda, conteudo) {

    const overlay = document.createElement('div');

    overlay.id = id;
    overlay.className = 'ecran-jogo-overlay';

    overlay.style.cssText = `
        position:fixed;
        inset:0;
        z-index:20000;
        display:flex;
        align-items:center;
        justify-content:center;
        background:rgba(2,7,18,.94);
        padding:20px;
        box-sizing:border-box;
    `;

    overlay.innerHTML = `
        <div
            class="painel-ecran-jogo"
            style="
                background:#091a2d;
                border:2px solid ${corBorda};
                color:white;
                max-width:520px;
                width:100%;
                padding:36px;
                text-align:center;
                border-radius:16px;
                font-family:Arial,sans-serif;
                box-sizing:border-box;
                line-height:1.6;
            "
        >
            ${conteudo}
        </div>
    `;

    document.body.appendChild(overlay);

    return overlay;
}

// Mesmo estilo dos botões do menu
const estiloBotao = `
    display:block;
    width:100%;
    margin-top:20px;
    padding:15px;
    border:1px solid #00d9ff;
    border-radius:8px;
    background:#07334a;
    color:#fff;
    font-size:17px;
    font-weight:bold;
    cursor:pointer;
`;

// Ecrã de apresentação com os objetivos
function mostrarIntroducao(aoComecar) {

    const overlay = criarOverlay(
        'nivel2-intro-overlay',
        '#ff6a3d',
        `
            <h1 style="color:#ff6a3d">NÍVEL 2 — REATOR</h1>

            <p>O reator está instável. Chega à saída!</p>

            <p style="text-align:left">
                ⚡ Recolhe as ${totalEnergias} energias<br>
                🖥️ Ativa os ${terminais.length} terminais (F)<br>
                🛸 Derrota a ${boss.nome} e os drones dela<br>
                ☣️ Cuidado com os poços de ácido e os drones!
            </p>

            <button
                id="comecar-nivel2"
                class="botao-ecran-jogo"
                style="${estiloBotao}"
            >
                ▶ COMEÇAR
            </button>
        `
    );

    document.getElementById('comecar-nivel2')
        .addEventListener('click', () => {

            overlay.remove();

            aoComecar();
        });
}

function concluirNivel2() {

    if (gameManager.terminou) {
        return;
    }

    gameManager.terminou = true;
    player.objeto.visible = true;

    mensagemTerminal.style.display = 'none';

    criarOverlay(
        'nivel-concluido-overlay',
        '#00ffab',
        `
            <h1 style="color:#00ffab">ESCAPASTE!</h1>

            <p>
                Concluíste o Nível 2 e saíste do laboratório.
            </p>

            <p>
                ⚡ ${totalEnergias}/${totalEnergias} energias
                · ✓ ${terminais.length}/${terminais.length} terminais
                · 🛸 ${boss.nome} derrotada
            </p>

            <button
                id="voltar-menu-vitoria"
                class="botao-ecran-jogo"
                style="${estiloBotao}"
            >
                VOLTAR AO MENU
            </button>
        `
    );

    document.getElementById('voltar-menu-vitoria')
        .addEventListener('click', () => {

            window.location.assign(
                window.location.pathname
            );
        });
}

function verificarPorta() {

    if (!portaDesbloqueada || gameManager.terminou) {
        return;
    }

    const posicao =
        player.corpoFisico.translation();

    if (
        Math.abs(posicao.x - portaX) < 0.8 &&
        Math.abs(posicao.y - portaY) < 1.1
    ) {
        concluirNivel2();
    }
}

// ========================================
// 14. CÂMARA E REDIMENSIONAMENTO
// ========================================

function redimensionar() {

    const largura = window.innerWidth;
    const altura = window.innerHeight;

    const proporcao = largura / altura;

    const larguraVisivel = Math.max(
        18,
        10 * proporcao
    );

    const alturaVisivel =
        larguraVisivel / proporcao;

    camera.left = -larguraVisivel / 2;
    camera.right = larguraVisivel / 2;

    camera.top = alturaVisivel / 2;
    camera.bottom = -alturaVisivel / 2;

    camera.updateProjectionMatrix();

    renderer.setSize(largura, altura);
}

window.addEventListener(
    'resize',
    redimensionar
);

redimensionar();

function atualizarCamera(delta) {

    const posicao =
        player.corpoFisico.translation();

    const metadeVista =
        (camera.right - camera.left) / 2;

    // Dentro da arena a câmara fica presa à zona do boss
    const inicio = arenaFechada
        ? INICIO_ARENA
        : INICIO_NIVEL;

    const minimo =
        inicio + metadeVista;

    const maximo =
        FIM_NIVEL - metadeVista;

    const alvoX = THREE.MathUtils.clamp(
        posicao.x,
        Math.min(minimo, maximo),
        Math.max(minimo, maximo)
    );

    camera.position.x = THREE.MathUtils.lerp(
        camera.position.x,
        alvoX,
        Math.min(1, delta * 5)
    );
}

// ========================================
// 15. LOOP PRINCIPAL
// ========================================

const clock = new THREE.Clock();

let acumulador = 0;
let tempoTotal = 0;

function atualizar() {

    const delta = Math.min(
        clock.getDelta(),
        0.05
    );

    // Esperar pelo início ou fim do jogo
    if (!jogoIniciado || gameManager.terminou) {
        renderer.render(cena, camera);
        return;
    }

    acumulador += delta;
    tempoTotal += delta;

    // Física do jogador e plataformas móveis
    while (acumulador >= PASSO_FISICA) {

        player.atualizarFisica();

        let transporteHorizontal = 0;

        for (const plataforma of plataformasMoveis) {

            const apoiado =
                plataforma.estaJogadorEmCima(
                    player.corpoFisico
                );

            plataforma.atualizarFisica(
                PASSO_FISICA
            );

            if (apoiado) {
                transporteHorizontal =
                    plataforma.velocidadeHorizontal;
            }
        }

        if (transporteHorizontal !== 0) {

            const velocidade =
                player.corpoFisico.linvel();

            player.corpoFisico.setLinvel(
                {
                    x: velocidade.x +
                        transporteHorizontal,
                    y: velocidade.y
                },
                true
            );
        }

        mundo.step();

        acumulador -= PASSO_FISICA;
    }

    // Sincronizar imagens
    for (const plataforma of plataformasMoveis) {
        plataforma.atualizarVisual();
    }

    player.atualizarVisual(delta);

    atualizarAcido(tempoTotal);
    atualizarBarreira(tempoTotal);

    // Terminais
    atualizarMensagemTerminal();

    // Vidas antes de qualquer dano neste frame
    const vidasAntes = gameManager.vidas;

    const posicaoJogador =
        player.corpoFisico.translation();

    // Inimigos, drones e boss
    for (const inimigo of inimigos) {
        inimigo.atualizar(delta);
    }

    for (const drone of drones) {
        drone.atualizar(delta, posicaoJogador, gameManager);
    }

    boss.atualizar(delta, posicaoJogador, gameManager);

    // Disparos do jogador
    player.atualizarDisparo(
        delta,
        bulletManager
    );

    bulletManager.atualizar(
        delta,
        alvos
    );

    // Checkpoints
    atualizarCheckpoints();

    // Sistema de vidas (contacto com inimigos)
    gameManager.atualizar(delta);

    if (!gameManager.terminou) {
        atualizarLasers(tempoTotal);
        verificarQueda();
    }

    // Reaparecer se perdeu uma vida
    if (
        !gameManager.terminou &&
        gameManager.vidas < vidasAntes
    ) {
        reaparecerNoCheckpoint();
    }

    // Objetivos do nível
    if (!gameManager.terminou) {

        const posicao =
            player.corpoFisico.translation();

        atualizarEnergias(
            tempoTotal,
            posicao
        );

        verificarObjetivos();
        verificarEntradaArena(posicao);
        verificarPorta();
        atualizarCamera(delta);
    }

    renderer.render(cena, camera);
}

renderer.setAnimationLoop(atualizar);

// ========================================
// INÍCIO DO NÍVEL
// ========================================

function comecar() {

    jogoIniciado = true;

    clock.getDelta();
}

const parametros = new URLSearchParams(
    window.location.search
);

if (parametros.get('reiniciar') === '1') {

    // Limpar o parâmetro, mas continuar no Nível 2
    window.history.replaceState(
        null,
        '',
        window.location.pathname + '?nivel=2'
    );

    comecar();

} else {

    mostrarIntroducao(comecar);
}
