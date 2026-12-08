import { mostrarGameOver } from '../Scenes/GameOverScene.js';
import som from './AudioManager.js';


export default class GameManager {

    constructor(player, inimigos) {

        this.player = player;
        this.inimigos = inimigos;

        this.vidasMaximas = 3;
        this.vidas = 3;

        this.invulnerabilidade = 0;
        this.duracaoInvulnerabilidade = 1.5;

        this.terminou = false;

        // true quando o jogador perde todas as vidas
        this.derrota = false;

        // HUD das vidas
        this.hud = document.getElementById('vidas-hud');

        if (!this.hud) {
            this.hud = document.createElement('div');
            this.hud.id = 'vidas-hud';
            document.body.appendChild(this.hud);
        }

        this.atualizarHUD();
    }

    // ========================================
    // HUD
    // ========================================

    atualizarHUD() {

        const coracoes =
            '❤️'.repeat(this.vidas) +
            '🖤'.repeat(this.vidasMaximas - this.vidas);

        this.hud.textContent = `VIDAS  ${coracoes}`;
    }

    // ========================================
    // ATUALIZAÇÃO DO JOGO
    // ========================================

    atualizar(delta) {

        if (this.terminou) return;

        this.invulnerabilidade = Math.max(
            0,
            this.invulnerabilidade - delta
        );

        const invulneravel =
            this.invulnerabilidade > 0;

        // Piscar depois de receber dano
        this.player.objeto.visible =
            !invulneravel ||
            Math.floor(this.invulnerabilidade * 12) % 2 === 0;

        if (invulneravel) return;

        const posicao =
            this.player.corpoFisico.translation();

        for (const inimigo of this.inimigos) {

            if (!inimigo.ativo) continue;

            const colisaoX =
                Math.abs(posicao.x - inimigo.x) <
                0.45 + inimigo.largura / 2;

            const colisaoY =
                Math.abs(posicao.y - inimigo.y) <
                0.55 + inimigo.altura / 2;

            if (colisaoX && colisaoY) {

                this.receberDano();
                break;
            }
        }
    }

    // ========================================
    // RECUPERAR VIDAS (antes de cada boss)
    // ========================================

    recuperarVidas() {

        this.vidas = this.vidasMaximas;
        this.atualizarHUD();
    }

    // ========================================
    // RECEBER DANO
    // ========================================

    receberDano() {

        if (
            this.terminou ||
            this.invulnerabilidade > 0
        ) {
            return;
        }

        this.vidas = Math.max(0, this.vidas - 1);

        this.atualizarHUD();

        som.dano();

        if (this.vidas === 0) {

            this.fimDoJogo();

        } else {

            this.invulnerabilidade =
                this.duracaoInvulnerabilidade;
        }
    }

    // ========================================
    // ECRÃ DE GAME OVER
    // ========================================

    fimDoJogo() {

        if (this.terminou) return;

        this.terminou = true;
        this.derrota = true;
        this.player.objeto.visible = true;

        som.pararMusica();
        som.derrota();

        // Deixar ver a animação de morte do robô antes do ecrã
        // (o ecrã está em Scenes/GameOverScene.js)
        setTimeout(mostrarGameOver, 1300);
    }
}
