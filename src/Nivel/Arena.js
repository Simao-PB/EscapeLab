import * as THREE from 'three';

import {
    carregarTextura,
    criarColisorEstatico,
    criarHUD
} from './Utilitarios.js';
import som from '../Scripts/AudioManager.js';

// ========================================
// ARENA DO BOSS E PORTA DE SAÍDA
// ----------------------------------------
// 1. Barreira vermelha fechada no início da arena
// 2. Abre quando os objetivos estão concluídos
// 3. Fecha atrás do jogador quando ele entra
// 4. A porta de saída abre quando o boss morre
// ========================================

const ALTURA_PORTA = 2;

export default class Arena {

    // opcoes: { xBarreira, inicioArena, portaX, yChao, mensagemBoss }
    constructor(cena, mundo, opcoes) {

        this.mundo = mundo;
        this.opcoes = opcoes;

        this.barreiraAberta = false;
        this.arenaFechada = false;
        this.portaAberta = false;

        this.hud = criarHUD('estado-porta', '🔒 SAÍDA BLOQUEADA');

        this.criarBarreira(cena);
        this.criarPorta(cena);
    }

    // ====================================
    // BARREIRA
    // ====================================

    criarBarreira(cena) {

        this.materialBarreira = new THREE.MeshBasicMaterial({
            color: 0xff304f,
            transparent: true,
            opacity: 0.55,
            depthWrite: false
        });

        this.barreira = new THREE.Mesh(
            new THREE.PlaneGeometry(0.35, 8),
            this.materialBarreira
        );

        this.barreira.position.set(this.opcoes.xBarreira, 0.2, 0.9);

        cena.add(this.barreira);

        this.colisorBarreira = this.criarColisorBarreira();
    }

    criarColisorBarreira() {
        return criarColisorEstatico(
            this.mundo, this.opcoes.xBarreira, 0, 0.35, 12
        );
    }

    abrirBarreira() {

        if (this.barreiraAberta) {
            return;
        }

        this.barreiraAberta = true;

        this.mundo.removeCollider(this.colisorBarreira, true);
        this.colisorBarreira = null;

        this.barreira.visible = false;

        som.barreira();

        this.hud.textContent = '⚠️ BARREIRA ABERTA - ENFRENTA O BOSS';
    }

    // A barreira volta a fechar atrás do jogador
    fecharArena() {

        this.arenaFechada = true;

        this.colisorBarreira = this.criarColisorBarreira();
        this.barreira.visible = true;

        this.hud.textContent = this.opcoes.mensagemBoss;
    }

    // Devolve true no momento em que o jogador entra na arena
    verificarEntrada(posicaoJogador) {

        const entrou =
            this.barreiraAberta &&
            !this.arenaFechada &&
            posicaoJogador.x > this.opcoes.inicioArena + 3;

        if (entrou) {
            this.fecharArena();
        }

        return entrou;
    }

    // Barreira a piscar
    atualizar(tempo) {

        if (this.barreira.visible) {
            this.materialBarreira.opacity = 0.4 + Math.sin(tempo * 8) * 0.2;
        }
    }

    // ====================================
    // PORTA DE SAÍDA
    // ====================================

    criarPorta(cena) {

        this.texturaPortaFechada = carregarTextura('assets/images/door_locked.png');
        this.texturaPortaAberta = carregarTextura('assets/images/door_unlocked.png');

        this.materialPorta = new THREE.MeshBasicMaterial({
            map: this.texturaPortaFechada,
            transparent: true,
            depthWrite: false,
            side: THREE.DoubleSide
        });

        const porta = new THREE.Mesh(
            new THREE.PlaneGeometry(2, ALTURA_PORTA),
            this.materialPorta
        );

        this.portaY = this.opcoes.yChao + ALTURA_PORTA / 2;

        porta.position.set(this.opcoes.portaX, this.portaY, 0.25);

        cena.add(porta);
    }

    abrirPorta() {

        this.portaAberta = true;

        som.porta();

        this.materialPorta.map = this.texturaPortaAberta;
        this.materialPorta.needsUpdate = true;

        this.hud.textContent = '🔓 SAÍDA DESBLOQUEADA';
    }

    // O jogador chegou à porta aberta?
    jogadorNaPorta(posicaoJogador) {

        return (
            this.portaAberta &&
            Math.abs(posicaoJogador.x - this.opcoes.portaX) < 0.8 &&
            Math.abs(posicaoJogador.y - this.portaY) < 1.1
        );
    }
}
