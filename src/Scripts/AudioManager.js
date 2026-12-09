// ========================================
// SOM E MÚSICA
// ----------------------------------------
// Toca os ficheiros de áudio da pasta
// public/assets/audio/ (ver ASSETS_LICENCAS.txt).
//
// Uso:  import som from './AudioManager.js';
//       som.disparo();  som.tocarMusica('boss');
//
// Tecla M ou botão 🔊 no ecrã: ligar/desligar o som.
// ========================================

const PASTA_AUDIO = 'assets/audio/';

const CHAVE_MUDO = 'escapeLab_somDesligado';

// Ficheiros de áudio usados no jogo
const FICHEIROS = {
    disparo: 'disparo.wav',
    salto: 'salto.wav',
    energia: 'energia.wav',
    vitoria: 'vitoria.wav',
    derrota: 'derrota.wav',
    musicaNivel: 'musica_nivel.mp3',
    musicaBoss: 'musica_boss.mp3'
};

// Música de cada situação do jogo (null = sem música)
// Para acrescentar uma música: pôr o ficheiro em FICHEIROS e o nome aqui.
const MUSICAS = {
    nivel1: 'musicaNivel',
    nivel2: 'musicaNivel',
    boss: 'musicaBoss',
    vitoria: null
};

class AudioManager {

    constructor() {

        this.contexto = null;
        this.desligado = this.lerPreferencia();

        // Sons já prontos a tocar (AudioBuffer)
        this.sons = {};

        // Música a tocar neste momento
        this.musicaAtual = null;
        this.fonteMusica = null;

        // Começar já a descarregar os ficheiros
        this.downloads = this.descarregarFicheiros();

        // O browser só deixa tocar som depois de um clique/tecla
        window.addEventListener('pointerdown', () => this.iniciar());
        window.addEventListener('keydown', () => this.iniciar());

        // Tecla M: ligar/desligar o som
        window.addEventListener('keydown', (evento) => {
            if (evento.code === 'KeyM' && !evento.repeat) {
                this.alternarSom();
            }
        });

        this.criarBotao();
    }

    // ====================================
    // CARREGAR OS FICHEIROS
    // ====================================

    descarregarFicheiros() {

        const downloads = {};

        for (const [nome, ficheiro] of Object.entries(FICHEIROS)) {

            downloads[nome] = fetch(PASTA_AUDIO + ficheiro)
                .then(resposta => {
                    if (!resposta.ok) {
                        throw new Error(`HTTP ${resposta.status}`);
                    }
                    return resposta.arrayBuffer();
                })
                .catch(erro => {
                    console.error(`Não foi possível carregar o som ${ficheiro}:`, erro);
                    return null;
                });
        }

        return downloads;
    }

    // Converter os ficheiros descarregados em sons prontos a tocar
    async descodificarSons() {

        for (const [nome, download] of Object.entries(this.downloads)) {

            const dados = await download;

            if (!dados) {
                continue;
            }

            try {
                this.sons[nome] = await this.contexto.decodeAudioData(dados);
            } catch (erro) {
                console.error(`Formato de áudio não suportado: ${FICHEIROS[nome]}`, erro);
            }
        }

        // Se já havia música pedida, começar agora
        if (this.musicaAtual && !this.fonteMusica) {
            this.iniciarFonteMusica();
        }
    }

    // ====================================
    // PREPARAÇÃO
    // ====================================

    iniciar() {

        if (!this.contexto) {

            const Contexto = window.AudioContext || window.webkitAudioContext;

            if (!Contexto) {
                return;
            }

            this.contexto = new Contexto();

            // Volume geral, da música e dos efeitos
            this.volumeGeral = this.contexto.createGain();
            this.volumeGeral.gain.value = this.desligado ? 0 : 1;
            this.volumeGeral.connect(this.contexto.destination);

            this.volumeMusica = this.contexto.createGain();
            this.volumeMusica.gain.value = 0.35;
            this.volumeMusica.connect(this.volumeGeral);

            this.volumeEfeitos = this.contexto.createGain();
            this.volumeEfeitos.gain.value = 0.7;
            this.volumeEfeitos.connect(this.volumeGeral);

            this.descodificarSons();
        }

        if (this.contexto.state === 'suspended') {
            this.contexto.resume();
        }
    }

    // ====================================
    // LIGAR / DESLIGAR
    // ====================================

    lerPreferencia() {
        try {
            return localStorage.getItem(CHAVE_MUDO) === 'sim';
        } catch {
            return false;
        }
    }

    alternarSom() {

        this.desligado = !this.desligado;

        try {
            localStorage.setItem(CHAVE_MUDO, this.desligado ? 'sim' : 'nao');
        } catch {
            // Sem armazenamento: a preferência não fica guardada
        }

        if (this.contexto) {
            this.volumeGeral.gain.setTargetAtTime(
                this.desligado ? 0 : 1,
                this.contexto.currentTime,
                0.05
            );
        }

        this.atualizarBotao();
    }

    criarBotao() {

        this.botao = document.createElement('button');
        this.botao.id = 'botao-som';
        this.botao.type = 'button';

        this.botao.addEventListener('click', (evento) => {
            evento.stopPropagation();
            this.iniciar();
            this.alternarSom();
            this.botao.blur();
        });

        document.body.appendChild(this.botao);

        this.atualizarBotao();
    }

    atualizarBotao() {

        this.botao.textContent = this.desligado ? '🔇' : '🔊';
        this.botao.title = this.desligado
            ? 'Ligar o som (M)'
            : 'Desligar o som (M)';
    }

    // ====================================
    // TOCAR UM EFEITO SONORO
    // nome:       chave de FICHEIROS
    // velocidade: 1 = normal; < 1 mais grave; > 1 mais agudo
    // volume:     1 = normal
    // ====================================

    tocar(nome, { velocidade = 1, volume = 1 } = {}) {

        const buffer = this.sons[nome];

        if (!buffer || !this.contexto || this.contexto.state !== 'running') {
            return;
        }

        const fonte = this.contexto.createBufferSource();
        fonte.buffer = buffer;
        fonte.playbackRate.value = velocidade;

        const ganho = this.contexto.createGain();
        ganho.gain.value = volume;

        fonte.connect(ganho);
        ganho.connect(this.volumeEfeitos);

        fonte.start();
    }

    // ====================================
    // EFEITOS SONOROS DO JOGO
    // Os que têm ficheiro tocam-no; alguns reutilizam
    // um som com outro tom. Os restantes ficam em silêncio
    // até haver um ficheiro para eles.
    // ====================================

    // Jogador
    disparo() { this.tocar('disparo', { volume: 0.6 }); }
    salto() { this.tocar('salto', { volume: 0.8 }); }

    // Objetivos
    energia() { this.tocar('energia'); }
    terminal() { this.tocar('energia', { velocidade: 0.75 }); }
    checkpoint() { this.tocar('energia', { velocidade: 1.25, volume: 0.8 }); }
    porta() { this.tocar('energia', { velocidade: 0.6 }); }

    // Inimigos (mesmo som do disparo, mais grave e mais baixo)
    disparoInimigo() { this.tocar('disparo', { velocidade: 0.7, volume: 0.35 }); }

    // Fim de nível e Game Over
    vitoria() { this.tocar('vitoria'); }
    derrota() { this.tocar('derrota'); }

    // Sem ficheiro de áudio (ficam em silêncio)
    impacto() {}
    inimigoDestruido() {}
    dano() {}
    barreira() {}
    avisoBoss() {}
    explosao() {}
    explosaoGrande() {}
    clique() {}

    // ====================================
    // MÚSICA DE FUNDO (em loop)
    // ====================================

    tocarMusica(situacao) {

        const nome = MUSICAS[situacao] ?? null;

        if (nome === this.musicaAtual) {
            return;
        }

        this.pararFonteMusica();
        this.musicaAtual = nome;

        if (nome) {
            this.iniciarFonteMusica();
        }
    }

    pararMusica() {
        this.pararFonteMusica();
        this.musicaAtual = null;
    }

    iniciarFonteMusica() {

        const buffer = this.sons[this.musicaAtual];

        // Ainda a carregar: começa quando estiver pronta (descodificarSons)
        if (!buffer || !this.contexto) {
            return;
        }

        this.fonteMusica = this.contexto.createBufferSource();
        this.fonteMusica.buffer = buffer;
        this.fonteMusica.loop = true;
        this.fonteMusica.connect(this.volumeMusica);
        this.fonteMusica.start();
    }

    pararFonteMusica() {

        if (this.fonteMusica) {
            this.fonteMusica.stop();
            this.fonteMusica.disconnect();
            this.fonteMusica = null;
        }
    }
}

// Um só gestor de som para todo o jogo
const som = new AudioManager();

export default som;
