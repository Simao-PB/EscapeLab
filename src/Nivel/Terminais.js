import SecurityTerminal from '../Prefabs/SecurityTerminal.js';
import { criarHUD } from './Utilitarios.js';
import som from '../Scripts/AudioManager.js';

// ========================================
// SISTEMA DE TERMINAIS
// Cria os terminais, mostra "Pressiona F"
// quando o jogador está perto e ativa-os.
// ========================================

export default class SistemaTerminais {

    // lista: [{ x, nome }]
    // podeInteragir: função que diz se o jogo está a decorrer
    constructor(cena, lista, yChao, obterPosicaoJogador, podeInteragir) {

        this.terminais = lista.map(
            ({ x, nome }) => new SecurityTerminal(cena, x, yChao, nome)
        );

        this.obterPosicaoJogador = obterPosicaoJogador;

        this.hud = criarHUD('terminais-hud', '');
        this.mensagem = criarHUD('mensagem-terminal', '');
        this.mensagem.style.display = 'none';

        this.atualizarHUD();

        // Tecla F para ativar o terminal mais próximo
        window.addEventListener('keydown', (evento) => {

            if (
                !podeInteragir() ||
                evento.repeat ||
                evento.code !== 'KeyF'
            ) {
                return;
            }

            const terminal = this.terminalPerto();

            if (terminal && terminal.ativar()) {
                som.terminal();
                this.atualizarHUD();
                this.atualizarMensagem();
            }
        });
    }

    get total() {
        return this.terminais.length;
    }

    ativos() {
        return this.terminais.filter(terminal => terminal.ativado).length;
    }

    todosAtivos() {
        return this.ativos() === this.total;
    }

    atualizarHUD() {
        this.hud.textContent = `TERMINAIS: ${this.ativos()}/${this.total}`;
    }

    // Terminal ainda desligado ao alcance do jogador
    terminalPerto() {

        const posicao = this.obterPosicaoJogador();

        return this.terminais.find(
            terminal => !terminal.ativado && terminal.estaPerto(posicao)
        );
    }

    atualizarMensagem() {

        const terminal = this.terminalPerto();

        this.mensagem.style.display = terminal ? 'block' : 'none';

        if (terminal) {
            this.mensagem.textContent = `Pressiona F para ativar ${terminal.nome}`;
        }
    }

    esconderMensagem() {
        this.mensagem.style.display = 'none';
    }
}
