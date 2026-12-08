import Checkpoint from '../Prefabs/Checkpoint.js';
import som from '../Scripts/AudioManager.js';

// ========================================
// SISTEMA DE CHECKPOINTS
// Guarda o último ponto onde o jogador reaparece.
// ========================================

// Altura a que o jogador reaparece (em cima do chão)
const Y_RESPAWN = -3.2;

export default class SistemaCheckpoints {

    // posicoesX: lista com o x de cada checkpoint
    constructor(cena, posicoesX, yChao, xInicial) {

        this.checkpoints = posicoesX.map(x => new Checkpoint(cena, x, yChao));

        this.pontoRespawn = { x: xInicial, y: Y_RESPAWN };
    }

    atualizar(posicaoJogador) {

        for (const checkpoint of this.checkpoints) {

            if (checkpoint.verificarAtivacao(posicaoJogador)) {
                som.checkpoint();
                this.pontoRespawn = { x: checkpoint.x, y: Y_RESPAWN };
            }
        }
    }

    // Usado ao entrar na arena: o respawn passa a ser lá dentro
    ativarUltimo() {

        const ultimo = this.checkpoints[this.checkpoints.length - 1];

        ultimo.ativar();

        this.pontoRespawn = { x: ultimo.x, y: Y_RESPAWN };
    }
}
