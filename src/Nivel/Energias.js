import Energia from '../Prefabs/Collectible.js';
import { criarHUD } from './Utilitarios.js';
import som from '../Scripts/AudioManager.js';

// ========================================
// SISTEMA DE ENERGIAS
// Cria as energias do nível e atualiza o HUD.
// ========================================

export default class SistemaEnergias {

    // posicoes: lista de [x, y]
    constructor(cena, posicoes) {

        this.energias = posicoes.map(([x, y]) => new Energia(cena, x, y));

        this.total = this.energias.length;
        this.recolhidas = 0;

        this.hud = criarHUD('energia-hud', '');
        this.atualizarHUD();
    }

    atualizarHUD() {
        this.hud.textContent = `⚡ ENERGIA: ${this.recolhidas}/${this.total}`;
    }

    atualizar(tempo, posicaoJogador) {

        for (const energia of this.energias) {

            if (energia.atualizar(tempo, posicaoJogador)) {
                som.energia();
                this.recolhidas++;
                this.atualizarHUD();
            }
        }
    }

    todasRecolhidas() {
        return this.recolhidas === this.total;
    }
}
