// ========================================
// SOM E MÚSICA (Web Audio API)
// ----------------------------------------
// Todos os sons e músicas são gerados aqui,
// em código, com osciladores e ruído.
// Não há ficheiros de áudio externos.
//
// Uso:  import som from './AudioManager.js';
//       som.disparo();  som.tocarMusica('nivel1');
//
// Tecla M ou botão 🔊 no ecrã: ligar/desligar o som.
// ========================================

const CHAVE_MUDO = 'escapeLab_somDesligado';

// Frequência (Hz) de uma nota MIDI (60 = Dó central)
function nota(midi) {
    return 440 * Math.pow(2, (midi - 69) / 12);
}

// ========================================
// MÚSICAS
// Cada música é um padrão de 16 passos que se repete.
// Números = notas MIDI; null = silêncio.
// ========================================

const MUSICAS = {

    // Nível 1: calmo e misterioso (Lá menor)
    nivel1: {
        bpm: 104,
        baixo: [45, null, 45, null, 48, null, 48, null, 43, null, 43, null, 40, null, 43, null],
        melodia: [69, 72, 76, 72, 69, 72, 76, 79, 67, 71, 74, 71, 64, 67, 71, 74],
        bateria: 'suave'
    },

    // Nível 2: mais tenso (Ré menor)
    nivel2: {
        bpm: 116,
        baixo: [38, 38, null, 38, 41, null, 41, null, 36, 36, null, 36, 33, null, 36, null],
        melodia: [62, 65, 69, 65, 62, 65, 70, 69, 60, 64, 67, 64, 57, 60, 64, 67],
        bateria: 'suave'
    },

    // Luta com o boss: rápido e forte
    boss: {
        bpm: 150,
        baixo: [40, 40, 52, 40, 40, 52, 43, 45, 40, 40, 52, 40, 38, 50, 39, 51],
        melodia: [76, null, 74, 76, 79, null, 76, 74, 72, null, 71, 72, 74, null, 71, 67],
        bateria: 'forte'
    },

    // Ecrã final: alegre (Dó maior)
    vitoria: {
        bpm: 120,
        baixo: [48, null, 55, null, 53, null, 55, null, 45, null, 52, null, 53, null, 55, null],
        melodia: [72, 76, 79, 84, 81, 79, 76, 79, 72, 76, 81, 84, 83, 79, 76, 74],
        bateria: 'suave'
    }
};

class AudioManager {

    constructor() {

        this.contexto = null;
        this.desligado = this.lerPreferencia();

        // Música atual
        this.musica = null;
        this.passo = 0;
        this.proximoPasso = 0;
        this.temporizador = null;

        // Ruído branco (para explosões, passos de bateria...)
        this.bufferRuido = null;

        // O browser só deixa tocar som depois de um clique/tecla
        const desbloquear = () => this.iniciar();

        window.addEventListener('pointerdown', (evento) => {

            this.iniciar();

            // Som de clique nos botões dos menus
            if (evento.target.closest('button') && evento.target !== this.botao) {
                this.clique();
            }
        });
        window.addEventListener('keydown', desbloquear);

        // Tecla M: ligar/desligar o som
        window.addEventListener('keydown', (evento) => {
            if (evento.code === 'KeyM' && !evento.repeat) {
                this.alternarSom();
            }
        });

        this.criarBotao();
    }

    // ====================================
    // PREPARAÇÃO
    // ====================================

    iniciar() {

        if (!this.contexto) {

            const Contexto = window.AudioContext || window.webkitAudioContext;

            if (!Contexto) {
                return false;
            }

            this.contexto = new Contexto();

            // Volume geral, da música e dos efeitos
            this.volumeGeral = this.contexto.createGain();
            this.volumeGeral.gain.value = this.desligado ? 0 : 1;
            this.volumeGeral.connect(this.contexto.destination);

            this.volumeMusica = this.contexto.createGain();
            this.volumeMusica.gain.value = 0.16;
            this.volumeMusica.connect(this.volumeGeral);

            this.volumeEfeitos = this.contexto.createGain();
            this.volumeEfeitos.gain.value = 0.45;
            this.volumeEfeitos.connect(this.volumeGeral);

            this.bufferRuido = this.criarRuido();
        }

        if (this.contexto.state === 'suspended') {
            this.contexto.resume();
        }

        return true;
    }

    criarRuido() {

        const duracao = 1;
        const buffer = this.contexto.createBuffer(
            1,
            this.contexto.sampleRate * duracao,
            this.contexto.sampleRate
        );

        const dados = buffer.getChannelData(0);

        for (let i = 0; i < dados.length; i++) {
            dados[i] = Math.random() * 2 - 1;
        }

        return buffer;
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
    // FUNÇÕES BASE PARA CRIAR SONS
    // ====================================

    // Só há som depois do primeiro clique/tecla do jogador
    podeTocar() {
        return this.contexto !== null && this.contexto.state === 'running';
    }

    // Um "bip": oscilador com volume que desce até zero
    tom({
        tipo = 'square',
        inicio,
        fim = inicio,
        duracao = 0.15,
        volume = 0.5,
        atraso = 0,
        destino = this.volumeEfeitos
    }) {

        if (!this.podeTocar()) return;

        const agora = this.contexto.currentTime + atraso;

        const oscilador = this.contexto.createOscillator();
        const ganho = this.contexto.createGain();

        oscilador.type = tipo;
        oscilador.frequency.setValueAtTime(inicio, agora);
        oscilador.frequency.exponentialRampToValueAtTime(
            Math.max(fim, 1),
            agora + duracao
        );

        ganho.gain.setValueAtTime(volume, agora);
        ganho.gain.exponentialRampToValueAtTime(0.001, agora + duracao);

        oscilador.connect(ganho);
        ganho.connect(destino);

        oscilador.start(agora);
        oscilador.stop(agora + duracao + 0.02);
    }

    // Ruído filtrado (explosões, impactos, pratos)
    ruido({
        duracao = 0.3,
        volume = 0.5,
        frequencia = 1000,
        tipoFiltro = 'lowpass',
        atraso = 0,
        destino = this.volumeEfeitos
    }) {

        if (!this.podeTocar()) return;

        const agora = this.contexto.currentTime + atraso;

        const fonte = this.contexto.createBufferSource();
        fonte.buffer = this.bufferRuido;

        const filtro = this.contexto.createBiquadFilter();
        filtro.type = tipoFiltro;
        filtro.frequency.value = frequencia;

        const ganho = this.contexto.createGain();
        ganho.gain.setValueAtTime(volume, agora);
        ganho.gain.exponentialRampToValueAtTime(0.001, agora + duracao);

        fonte.connect(filtro);
        filtro.connect(ganho);
        ganho.connect(destino);

        fonte.start(agora);
        fonte.stop(agora + duracao + 0.02);
    }

    // ====================================
    // EFEITOS SONOROS DO JOGO
    // ====================================

    // Tiro do jogador
    disparo() {
        this.tom({ tipo: 'square', inicio: 880, fim: 220, duracao: 0.09, volume: 0.18 });
    }

    // Salto do jogador
    salto() {
        this.tom({ tipo: 'square', inicio: 260, fim: 620, duracao: 0.14, volume: 0.15 });
    }

    // Tiro acertou num inimigo
    impacto() {
        this.tom({ tipo: 'triangle', inicio: 300, fim: 120, duracao: 0.08, volume: 0.35 });
        this.ruido({ duracao: 0.06, volume: 0.2, frequencia: 3000 });
    }

    // Inimigo destruído
    inimigoDestruido() {
        this.ruido({ duracao: 0.35, volume: 0.45, frequencia: 1200 });
        this.tom({ tipo: 'sawtooth', inicio: 400, fim: 60, duracao: 0.3, volume: 0.2 });
    }

    // Jogador perdeu uma vida
    dano() {
        this.tom({ tipo: 'sawtooth', inicio: 220, fim: 70, duracao: 0.35, volume: 0.35 });
        this.ruido({ duracao: 0.15, volume: 0.25, frequencia: 800 });
    }

    // Apanhar uma energia
    energia() {
        this.tom({ tipo: 'square', inicio: nota(84), duracao: 0.08, volume: 0.18 });
        this.tom({ tipo: 'square', inicio: nota(91), duracao: 0.14, volume: 0.18, atraso: 0.07 });
    }

    // Ativar um terminal
    terminal() {
        [72, 76, 79, 84].forEach((n, i) => {
            this.tom({ tipo: 'triangle', inicio: nota(n), duracao: 0.12, volume: 0.3, atraso: i * 0.07 });
        });
    }

    // Checkpoint ativado
    checkpoint() {
        this.tom({ tipo: 'sine', inicio: nota(76), duracao: 0.12, volume: 0.3 });
        this.tom({ tipo: 'sine', inicio: nota(83), duracao: 0.2, volume: 0.3, atraso: 0.1 });
    }

    // Barreira da arena abriu
    barreira() {
        this.tom({ tipo: 'sawtooth', inicio: 110, fim: 440, duracao: 0.6, volume: 0.25 });
        this.ruido({ duracao: 0.5, volume: 0.15, frequencia: 600, tipoFiltro: 'bandpass' });
    }

    // Aviso do boss antes de atacar
    avisoBoss() {
        this.tom({ tipo: 'square', inicio: 660, duracao: 0.08, volume: 0.12 });
        this.tom({ tipo: 'square', inicio: 660, duracao: 0.08, volume: 0.12, atraso: 0.14 });
    }

    // Projétil de um inimigo/boss
    disparoInimigo() {
        this.tom({ tipo: 'sawtooth', inicio: 500, fim: 150, duracao: 0.15, volume: 0.15 });
    }

    // Bomba ou queda do boss no chão
    explosao() {
        this.ruido({ duracao: 0.5, volume: 0.6, frequencia: 500 });
        this.tom({ tipo: 'sine', inicio: 120, fim: 40, duracao: 0.4, volume: 0.5 });
    }

    // Boss derrotado
    explosaoGrande() {
        for (let i = 0; i < 4; i++) {
            this.ruido({ duracao: 0.6, volume: 0.6, frequencia: 700 - i * 120, atraso: i * 0.25 });
            this.tom({ tipo: 'sine', inicio: 150, fim: 35, duracao: 0.5, volume: 0.45, atraso: i * 0.25 });
        }
    }

    // Porta de saída aberta
    porta() {
        [60, 64, 67, 72].forEach((n, i) => {
            this.tom({ tipo: 'square', inicio: nota(n), duracao: 0.18, volume: 0.2, atraso: i * 0.1 });
        });
    }

    // Nível concluído / vitória
    vitoria() {
        [72, 76, 79, 84, 79, 84].forEach((n, i) => {
            this.tom({ tipo: 'square', inicio: nota(n), duracao: 0.22, volume: 0.22, atraso: i * 0.13 });
        });
    }

    // Game Over
    derrota() {
        [67, 63, 60, 55].forEach((n, i) => {
            this.tom({ tipo: 'triangle', inicio: nota(n), duracao: 0.4, volume: 0.35, atraso: i * 0.28 });
        });
    }

    // Clique nos botões dos menus
    clique() {
        this.tom({ tipo: 'square', inicio: 600, fim: 900, duracao: 0.05, volume: 0.12 });
    }

    // ====================================
    // MÚSICA DE FUNDO
    // ====================================

    tocarMusica(nome) {

        const musica = MUSICAS[nome];

        if (!musica || this.musica === musica) {
            return;
        }

        this.musica = musica;
        this.passo = 0;
        this.proximoPasso = 0;

        // Agendar as notas um pouco à frente (mais preciso que setTimeout)
        if (!this.temporizador) {
            this.temporizador = setInterval(() => this.agendarMusica(), 25);
        }
    }

    pararMusica() {

        this.musica = null;

        clearInterval(this.temporizador);
        this.temporizador = null;
    }

    agendarMusica() {

        if (!this.musica || !this.contexto || this.contexto.state !== 'running') {
            return;
        }

        const agora = this.contexto.currentTime;

        // Recomeçar o relógio se a música acabou de começar
        if (this.proximoPasso < agora) {
            this.proximoPasso = agora + 0.05;
        }

        // Cada passo é uma semicolcheia (1/4 de batida)
        const duracaoPasso = 60 / this.musica.bpm / 4;

        while (this.proximoPasso < agora + 0.12) {

            this.tocarPasso(this.passo, this.proximoPasso - agora, duracaoPasso);

            this.passo = (this.passo + 1) % 16;
            this.proximoPasso += duracaoPasso;
        }
    }

    tocarPasso(passo, atraso, duracaoPasso) {

        const musica = this.musica;
        const destino = this.volumeMusica;

        // Baixo
        const notaBaixo = musica.baixo[passo];

        if (notaBaixo !== null) {
            this.tom({
                tipo: 'triangle',
                inicio: nota(notaBaixo),
                duracao: duracaoPasso * 1.8,
                volume: 0.9,
                atraso,
                destino
            });
        }

        // Melodia (arpejo)
        const notaMelodia = musica.melodia[passo];

        if (notaMelodia !== null) {
            this.tom({
                tipo: 'square',
                inicio: nota(notaMelodia),
                duracao: duracaoPasso * 0.9,
                volume: 0.22,
                atraso,
                destino
            });
        }

        // Bateria: bombo nos tempos, pratos nos contratempos
        if (passo % 4 === 0) {
            this.tom({
                tipo: 'sine',
                inicio: 140,
                fim: 45,
                duracao: 0.15,
                volume: musica.bateria === 'forte' ? 1 : 0.6,
                atraso,
                destino
            });
        }

        if (musica.bateria === 'forte' && passo % 8 === 4) {
            this.ruido({ duracao: 0.12, volume: 0.6, frequencia: 1800, tipoFiltro: 'bandpass', atraso, destino });
        }

        if (passo % 2 === 1) {
            this.ruido({ duracao: 0.04, volume: 0.25, frequencia: 7000, tipoFiltro: 'highpass', atraso, destino });
        }
    }
}

// Um só gestor de som para todo o jogo
const som = new AudioManager();

export default som;
