import * as THREE from 'three';

import Player from '../Scripts/Player.js';
import BulletManager from '../Scripts/BulletManager.js';
import GameManager from '../Scripts/GameManager.js';
import MovingPlatform from '../Prefabs/MovingPlatform.js';
import { criarMaterialPlataforma, criarPlataforma } from '../Prefabs/Platform.js';

import { criarMotor, PASSO_FISICA } from './Motor.js';
import { criarFundo, criarChao, criarParedes } from './Cenario.js';
import { seguirJogador } from './Camera.js';
import SistemaEnergias from './Energias.js';
import SistemaTerminais from './Terminais.js';
import SistemaCheckpoints from './Checkpoints.js';
import SistemaLasers from './Lasers.js';
import Arena from './Arena.js';
import som from '../Scripts/AudioManager.js';

// ========================================
// NÍVEL
// ----------------------------------------
// Constrói um nível a partir de uma configuração
// (ver Scenes/Level1.js e Scenes/Level2.js) e corre
// o ciclo principal do jogo.
//
// Objetivo de cada nível:
//   1. recolher as energias e ativar os terminais
//   2. a barreira abre -> entrar na arena
//   3. derrotar o boss -> a porta abre
//   4. chegar à porta -> config.aoConcluir()
// ========================================

const Y_CHAO = -3.8;

// Abaixo desta altura o jogador caiu num poço
const Y_QUEDA = -5.2;

// Onde o jogador começa
const X_INICIAL = -7;

export async function criarNivel(config) {

    const { inicio, fim, inicioArena, xBarreira } = config.limites;

    // ====================================
    // MOTOR E CENÁRIO
    // ====================================

    const { mundo, cena, camera, renderer } = await criarMotor(config.corFundo);

    // Título do nível no HUD
    const subtitulo = document.querySelector('#hud p');

    if (subtitulo) {
        subtitulo.textContent = config.nome;
    }

    criarFundo(cena, inicio, fim, config.tintaFundo);

    const atualizarAcido = criarChao(cena, mundo, {
        segmentos: config.chao.segmentos ?? [[inicio, fim]],
        yChao: Y_CHAO,
        cor: config.chao.cor,
        corLinha: config.chao.corLinha
    });

    criarParedes(mundo, inicio, fim);

    // ====================================
    // PLATAFORMAS
    // ====================================

    const materialPlataforma = criarMaterialPlataforma();

    for (const [x, y, largura] of config.plataformas) {
        criarPlataforma(cena, mundo, materialPlataforma, x, y, largura);
    }

    // [x, y, largura, amplitude, velocidade, eixo]
    const plataformasMoveis = config.plataformasMoveis.map(
        ([x, y, largura, amplitude, velocidade, eixo]) => new MovingPlatform(
            cena, mundo, materialPlataforma,
            x, y, largura, amplitude, velocidade, eixo
        )
    );

    // ====================================
    // JOGADOR, INIMIGOS E BOSS
    // ====================================

    const player = new Player(cena, mundo);
    const bulletManager = new BulletManager(cena);

    const posicaoJogador = () => player.corpoFisico.translation();

    // Inimigos no chão (só patrulham)
    const inimigos = config.criarInimigos(cena);

    // Inimigos que voam e disparam (ex.: drones)
    const voadores = config.criarVoadores ? config.criarVoadores(cena) : [];

    const boss = config.criarBoss(cena, {
        yChao: Y_CHAO,
        inicioArena,
        fim
    });

    // Tudo o que pode levar tiros / magoar por contacto
    const alvos = [...inimigos, ...voadores, boss];

    // Bosses que lançam inimigos (Drone-Mãe): juntá-los às listas
    boss.aoCriarDrone = (drone) => {
        voadores.push(drone);
        alvos.push(drone);
    };

    const gameManager = new GameManager(player, alvos);

    let jogoIniciado = false;

    // ====================================
    // OBJETIVOS E PERIGOS
    // ====================================

    const energias = new SistemaEnergias(cena, config.energias);

    const terminais = new SistemaTerminais(
        cena,
        config.terminais,
        Y_CHAO,
        posicaoJogador,
        () => jogoIniciado && !gameManager.terminou
    );

    const checkpoints = new SistemaCheckpoints(
        cena, config.checkpoints, Y_CHAO, X_INICIAL
    );

    const lasers = new SistemaLasers(
        cena, config.lasers.lista, config.lasers.ciclo, config.lasers.ligado
    );

    const arena = new Arena(cena, mundo, {
        xBarreira,
        inicioArena,
        portaX: config.portaX,
        yChao: Y_CHAO,
        mensagemBoss: config.mensagemBoss
    });

    boss.aoSerDerrotado = () => {
        arena.abrirPorta();

        // Voltar à música do nível
        som.tocarMusica(config.musica);
    };

    // ====================================
    // FUNÇÕES DO NÍVEL
    // ====================================

    function atualizarCamera(delta) {

        // Dentro da arena a câmara fica presa à zona do boss
        const inicioCamera = arena.arenaFechada ? inicioArena : inicio;

        seguirJogador(camera, posicaoJogador().x, inicioCamera, fim, delta);
    }

    function reaparecerNoCheckpoint() {

        player.corpoFisico.setTranslation(checkpoints.pontoRespawn, true);
        player.corpoFisico.setLinvel({ x: 0, y: 0 }, true);
        player.atualizarVisual(0);

        // Limpar ataques que estavam no ecrã
        boss.reiniciarAtaques();

        for (const voador of voadores) {
            voador.limparProjeteis();
        }

        atualizarCamera(1);
    }

    // Cair num poço de ácido
    function verificarQueda() {

        if (posicaoJogador().y > Y_QUEDA) {
            return;
        }

        gameManager.receberDano();

        if (!gameManager.terminou) {
            reaparecerNoCheckpoint();
        }
    }

    function verificarObjetivos() {

        if (energias.todasRecolhidas() && terminais.todosAtivos()) {
            arena.abrirBarreira();
        }
    }

    function verificarEntradaArena() {

        if (!arena.verificarEntrada(posicaoJogador())) {
            return;
        }

        // O jogador recupera todas as vidas antes do boss
        gameManager.recuperarVidas();

        // Se morrer, reaparece dentro da arena
        checkpoints.ativarUltimo();

        boss.ativar();

        som.tocarMusica('boss');
    }

    function concluir() {

        if (gameManager.terminou) {
            return;
        }

        gameManager.terminou = true;
        player.objeto.visible = true;

        terminais.esconderMensagem();

        som.pararMusica();
        som.vitoria();

        config.aoConcluir({
            energias: energias.total,
            terminais: terminais.total,
            nomeBoss: boss.nome
        });
    }

    // ====================================
    // FÍSICA (passos fixos de 1/60 s)
    // ====================================

    function passoFisica() {

        player.atualizarFisica();

        // As plataformas horizontais levam o jogador com elas
        let transporteHorizontal = 0;

        for (const plataforma of plataformasMoveis) {

            const apoiado = plataforma.estaJogadorEmCima(player.corpoFisico);

            plataforma.atualizarFisica(PASSO_FISICA);

            if (apoiado) {
                transporteHorizontal = plataforma.velocidadeHorizontal;
            }
        }

        if (transporteHorizontal !== 0) {

            const velocidade = player.corpoFisico.linvel();

            player.corpoFisico.setLinvel(
                { x: velocidade.x + transporteHorizontal, y: velocidade.y },
                true
            );
        }

        mundo.step();
    }

    // ====================================
    // CICLO PRINCIPAL
    // ====================================

    // Relógio do jogo (THREE.Timer substitui o antigo THREE.Clock)
    const relogio = new THREE.Timer();

    let acumulador = 0;
    let tempoTotal = 0;

    function atualizar() {

        relogio.update();

        const delta = Math.min(relogio.getDelta(), 0.05);

        // Game Over: só a animação de morte do robô continua
        if (gameManager.derrota) {
            player.animacao.atualizarMorte(delta);
            renderer.render(cena, camera);
            return;
        }

        // Esperar pelo início ou fim do jogo
        if (!jogoIniciado || gameManager.terminou) {
            renderer.render(cena, camera);
            return;
        }

        acumulador += delta;
        tempoTotal += delta;

        while (acumulador >= PASSO_FISICA) {
            passoFisica();
            acumulador -= PASSO_FISICA;
        }

        // Sincronizar imagens com a física
        for (const plataforma of plataformasMoveis) {
            plataforma.atualizarVisual();
        }

        player.atualizarVisual(delta);

        atualizarAcido(tempoTotal);
        arena.atualizar(tempoTotal);
        terminais.atualizarMensagem();

        // Vidas antes de qualquer dano neste frame
        const vidasAntes = gameManager.vidas;

        // Inimigos, voadores e boss
        for (const inimigo of inimigos) {
            inimigo.atualizar(delta);
        }

        for (const voador of voadores) {
            voador.atualizar(delta, posicaoJogador(), gameManager);
        }

        boss.atualizar(delta, posicaoJogador(), gameManager);

        // Disparos do jogador
        player.atualizarDisparo(delta, bulletManager);
        bulletManager.atualizar(delta, alvos);

        checkpoints.atualizar(posicaoJogador());

        // Dano por contacto com inimigos
        gameManager.atualizar(delta);

        if (!gameManager.terminou) {
            lasers.atualizar(tempoTotal, posicaoJogador(), gameManager);
            verificarQueda();
        }

        // Reaparecer se perdeu uma vida
        if (!gameManager.terminou && gameManager.vidas < vidasAntes) {
            reaparecerNoCheckpoint();
        }

        // Objetivos do nível
        if (!gameManager.terminou) {

            energias.atualizar(tempoTotal, posicaoJogador());

            verificarObjetivos();
            verificarEntradaArena();

            if (arena.jogadorNaPorta(posicaoJogador())) {
                concluir();
            }

            atualizarCamera(delta);
        }

        renderer.render(cena, camera);
    }

    renderer.setAnimationLoop(atualizar);

    // ====================================
    // O QUE O NÍVEL DEIXA USAR DE FORA
    // ====================================

    return {
        player,
        boss,
        gameManager,
        arena,
        voadores,

        // Começar a jogar (depois do menu/introdução)
        comecar() {
            som.tocarMusica(config.musica);
            jogoIniciado = true;
            // Não contar o tempo passado nos menus
            relogio.update();
        },

        // Usado nos testes/depuração
        concluir
    };
}
