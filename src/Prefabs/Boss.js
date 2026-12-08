import * as THREE from 'three';
import som from '../Scripts/AudioManager.js';

// ========================================
// BOSS FINAL - "SENTINELA X-01" (imagem: boss_robo.png)
// ----------------------------------------
// Estados:
//   adormecido -> espera que o jogador entre na arena
//   mover      -> flutua até uma nova posição
//   aviso      -> pisca antes de atacar (dá tempo ao jogador)
//   disparar   -> lança projéteis apontados ao jogador
//   saltar     -> sobe e cai em cima do jogador
//   impacto    -> ao cair cria ondas de choque no chão
//   morrer     -> animação de explosão
//
// Fase 2 (vida <= 50%): mais rápido e mais projéteis.
// ========================================

// Tinta aplicada à imagem do robô
const COR_CORPO = 0xffffff;
const COR_CORPO_FASE2 = 0xff8a8a;
const COR_ADORMECIDO = 0x6f7685;
const COR_AVISO = 0xffa500;

// Imagem do boss (640 x 531), virada para a direita
const PROPORCAO_IMAGEM = 531 / 640;

// Posição da boca do canhão e do olho na imagem
// (fração da largura/altura, a partir do centro)
const CANHAO = { x: -0.14, y: -0.07 };
const OLHO = { x: 0.01, y: 0.278 };

export default class Boss {

    // opcoes (todas opcionais):
    //   nome         -> nome na barra de vida
    //   vidaMaxima   -> vida do boss
    //   rapidez      -> multiplicador da velocidade dos ataques
    //   leque        -> projéteis extra de cada lado na fase 2
    //   corCorpo     -> tinta aplicada à imagem na fase 1
    //   salto        -> true para voltar a ligar o ataque de salto
    constructor(
        cena,
        x,
        yChao,
        limiteEsquerdo,
        limiteDireito,
        opcoes = {}
    ) {

        this.cena = cena;

        this.nome = opcoes.nome ?? 'SENTINELA X-01';
        this.rapidezBase = opcoes.rapidez ?? 1;
        this.leque = opcoes.leque ?? 1;

        // O salto tornava o boss demasiado forte: desligado por defeito
        this.salto = opcoes.salto ?? false;
        this.corCorpo = opcoes.corCorpo ?? COR_CORPO;

        // Dimensões (usadas também pelo BulletManager e GameManager)
        this.largura = 2.4;
        this.altura = 2.4;

        this.yChao = yChao;
        this.yBase = yChao + this.altura / 2 + 0.45;

        // Ao deslocar-se voa mais alto (o jogador pode passar por baixo)
        this.yAlto = this.yBase + 1.9;

        this.x = x;
        this.y = this.yBase;

        this.limiteEsquerdo = limiteEsquerdo;
        this.limiteDireito = limiteDireito;

        this.vidaMaxima = opcoes.vidaMaxima ?? 15;
        this.vida = this.vidaMaxima;

        // "ativo" = pode levar dano e causar dano por contacto
        this.ativo = false;
        this.derrotado = false;

        this.estado = 'adormecido';
        this.tempoEstado = 0;
        this.proximoAtaque = 'disparar';
        this.contadorAtaques = 0;

        this.alvoX = x;
        this.tempo = 0;
        this.tempoDano = 0;

        // Salto
        this.saltoInicioX = x;
        this.saltoAlvoX = x;

        // Disparos
        this.disparosRestantes = 0;
        this.tempoEntreDisparos = 0;

        this.projeteis = [];
        this.ondas = [];

        this.aoSerDerrotado = null;

        this.criarVisual();
        this.criarHUD();
    }

    // ====================================
    // VISUAL
    // ====================================

    criarVisual() {

        this.objeto = new THREE.Group();

        // Grupo que vira para o lado do jogador
        this.visual = new THREE.Group();

        this.larguraImagem = 3.0;
        this.alturaImagem = this.larguraImagem * PROPORCAO_IMAGEM;

        const textura = new THREE.TextureLoader().load(
            'assets/images/boss_robo.png'
        );

        textura.colorSpace = THREE.SRGBColorSpace;

        const geometria = new THREE.PlaneGeometry(
            this.larguraImagem,
            this.alturaImagem
        );

        this.materialCorpo = new THREE.MeshBasicMaterial({
            map: textura,
            color: COR_ADORMECIDO,
            transparent: true,
            depthWrite: false
        });

        const imagem = new THREE.Mesh(geometria, this.materialCorpo);

        // Cópia por cima, a branco, para piscar quando leva dano
        this.materialBrilho = new THREE.MeshBasicMaterial({
            map: textura,
            color: 0xffffff,
            transparent: true,
            opacity: 0,
            blending: THREE.AdditiveBlending,
            depthWrite: false
        });

        const brilho = new THREE.Mesh(geometria, this.materialBrilho);
        brilho.position.z = 0.01;

        // Luz no olho (pisca a laranja antes de atacar)
        this.materialOlho = new THREE.MeshBasicMaterial({
            color: COR_AVISO,
            transparent: true,
            opacity: 0
        });

        const olho = new THREE.Mesh(
            new THREE.CircleGeometry(this.larguraImagem * 0.06, 24),
            this.materialOlho
        );

        olho.position.set(
            this.larguraImagem * OLHO.x,
            this.alturaImagem * OLHO.y,
            0.02
        );

        this.visual.add(imagem, brilho, olho);
        this.objeto.add(this.visual);

        this.objeto.position.set(this.x, this.y, 0.7);

        this.cena.add(this.objeto);

        // Geometrias partilhadas pelos ataques
        this.geometriaProjetil = new THREE.CircleGeometry(0.2, 20);
        this.geometriaOnda = new THREE.PlaneGeometry(0.45, 0.55);
    }

    criarHUD() {

        this.hud = document.createElement('div');
        this.hud.id = 'boss-hud';

        this.hud.innerHTML = `
            <div class="boss-nome">${this.nome}</div>
            <div class="boss-barra">
                <div class="boss-barra-vida"></div>
            </div>
        `;

        this.hud.style.display = 'none';

        document.body.appendChild(this.hud);

        this.hudBarra = this.hud.querySelector('.boss-barra-vida');
    }

    atualizarHUD() {

        const percentagem = Math.max(
            0,
            this.vida / this.vidaMaxima
        ) * 100;

        this.hudBarra.style.width = `${percentagem}%`;

        this.hud.classList.toggle(
            'boss-fase2',
            this.estaNaFase2()
        );
    }

    // ====================================
    // ESTADO GERAL
    // ====================================

    estaNaFase2() {
        return this.vida <= this.vidaMaxima / 2;
    }

    ativar() {

        if (this.estado !== 'adormecido') {
            return;
        }

        this.ativo = true;
        this.hud.style.display = 'block';
        this.atualizarHUD();

        this.mudarEstado('mover');
        this.escolherNovaPosicao();
    }

    mudarEstado(novoEstado) {

        this.estado = novoEstado;
        this.tempoEstado = 0;

        if (novoEstado === 'aviso') {
            this.yInicioAviso = this.y;
            som.avisoBoss();
        }
    }

    escolherNovaPosicao(posicaoJogador) {

        const minimo = this.limiteEsquerdo + this.largura;
        const maximo = this.limiteDireito - this.largura;

        let alvo = THREE.MathUtils.randFloat(minimo, maximo);

        // Manter alguma distância do jogador
        if (
            posicaoJogador &&
            Math.abs(alvo - posicaoJogador.x) < 3
        ) {
            alvo = posicaoJogador.x < (minimo + maximo) / 2
                ? maximo
                : minimo;
        }

        this.alvoX = alvo;
    }

    // Chamado quando o jogador perde uma vida e reaparece
    reiniciarAtaques() {

        this.limparAtaques();

        if (this.ativo) {

            this.y = this.yAlto;
            this.mudarEstado('mover');
            this.alvoX = this.limiteDireito - this.largura;
        }
    }

    limparAtaques() {

        for (const projetil of this.projeteis) {
            this.cena.remove(projetil.objeto);
            projetil.objeto.material.dispose();
        }

        for (const onda of this.ondas) {
            this.cena.remove(onda.objeto);
            onda.objeto.material.dispose();
        }

        this.projeteis = [];
        this.ondas = [];
    }

    // ====================================
    // ATUALIZAÇÃO
    // ====================================

    atualizar(delta, posicaoJogador, gameManager) {

        if (this.estado === 'adormecido') {
            // Pequena respiração enquanto espera
            this.tempo += delta;
            this.objeto.position.y =
                this.yBase + Math.sin(this.tempo * 1.5) * 0.05;
            return;
        }

        this.tempo += delta;
        this.tempoEstado += delta;

        const fase2 = this.estaNaFase2();
        const rapidez = (fase2 ? 1.2 : 1) * this.rapidezBase;

        switch (this.estado) {

            case 'mover':
                this.estadoMover(delta, rapidez, posicaoJogador);
                break;

            case 'aviso':
                this.estadoAviso(rapidez, posicaoJogador);
                break;

            case 'disparar':
                this.estadoDisparar(delta, fase2, posicaoJogador);
                break;

            case 'saltar':
                this.estadoSaltar(rapidez);
                break;

            case 'impacto':
                this.estadoImpacto(rapidez, posicaoJogador);
                break;

            case 'morrer':
                this.estadoMorrer(delta);
                break;
        }

        this.atualizarProjeteis(delta, posicaoJogador, gameManager);
        this.atualizarOndas(delta, posicaoJogador, gameManager);
        this.atualizarVisual(delta, posicaoJogador);
    }

    estadoMover(delta, rapidez, posicaoJogador) {

        const velocidade = 3.5 * rapidez;
        const diferenca = this.alvoX - this.x;

        this.x += Math.sign(diferenca) *
            Math.min(Math.abs(diferenca), velocidade * delta);

        // Subir suavemente até à altura de voo
        const alvoY = this.yAlto + Math.sin(this.tempo * 3) * 0.2;
        this.y += (alvoY - this.y) * Math.min(1, delta * 4);

        const chegou = Math.abs(diferenca) < 0.05;
        const tempoMinimo = 1.2 / rapidez;

        if (chegou && this.tempoEstado > tempoMinimo) {
            this.mudarEstado('aviso');
        }

        // Evitar ficar preso a mover
        if (this.tempoEstado > 4) {
            this.mudarEstado('aviso');
        }

    }

    estadoAviso(rapidez, posicaoJogador) {

        const duracao = 1.0 / rapidez;

        // Descer para a altura de ataque enquanto avisa
        const t = Math.min(1, this.tempoEstado / duracao);

        this.y = THREE.MathUtils.lerp(this.yInicioAviso, this.yBase, t);

        if (this.tempoEstado < duracao) {
            return;
        }

        // Alternar ataques: disparo, disparo, salto (se estiver ligado)
        this.contadorAtaques++;

        const fazerSalto =
            this.salto &&
            this.contadorAtaques % (this.estaNaFase2() ? 2 : 3) === 0;

        if (fazerSalto) {

            this.saltoInicioX = this.x;
            this.saltoAlvoX = THREE.MathUtils.clamp(
                posicaoJogador.x,
                this.limiteEsquerdo + this.largura / 2,
                this.limiteDireito - this.largura / 2
            );

            this.mudarEstado('saltar');

        } else {

            this.disparosRestantes = this.estaNaFase2() ? 3 : 2;
            this.tempoEntreDisparos = 0;

            this.mudarEstado('disparar');
        }
    }

    estadoDisparar(delta, fase2, posicaoJogador) {

        this.y = this.yBase + Math.sin(this.tempo * 3) * 0.1;

        this.tempoEntreDisparos -= delta;

        if (this.tempoEntreDisparos > 0) {
            return;
        }

        if (this.disparosRestantes <= 0) {

            this.escolherNovaPosicao(posicaoJogador);
            this.mudarEstado('mover');
            return;
        }

        this.disparosRestantes--;
        this.tempoEntreDisparos = fase2 ? 0.45 : 0.6;

        // Disparar da boca do canhão (a imagem vira para o jogador)
        const lado = posicaoJogador.x < this.x ? -1 : 1;

        const origem = {
            x: this.x + lado * this.larguraImagem * CANHAO.x,
            y: this.y + this.alturaImagem * CANHAO.y
        };

        const velocidade = fase2 ? 5.5 : 4.5;

        this.criarProjetil(origem, posicaoJogador, velocidade, 0);
        som.disparoInimigo();

        // Na fase 2 dispara também em leque
        if (fase2) {

            for (let i = 1; i <= this.leque; i++) {
                this.criarProjetil(origem, posicaoJogador, velocidade, 0.3 * i);
                this.criarProjetil(origem, posicaoJogador, velocidade, -0.3 * i);
            }
        }
    }

    estadoSaltar(rapidez) {

        const duracao = 0.9 / rapidez;
        const t = Math.min(1, this.tempoEstado / duracao);

        // Movimento em arco
        this.x = THREE.MathUtils.lerp(
            this.saltoInicioX,
            this.saltoAlvoX,
            t
        );

        const alturaSalto = 4.5;

        this.y = this.yBase +
            Math.sin(t * Math.PI) * alturaSalto;

        // Na descida, cair mais rápido até ao chão
        if (t > 0.5) {

            const queda = (t - 0.5) * 2;
            const yChao = this.yChao + this.altura / 2;

            this.y = THREE.MathUtils.lerp(
                this.yBase + alturaSalto,
                yChao,
                queda * queda
            );
        }

        if (t >= 1) {

            this.y = this.yChao + this.altura / 2;

            // Criar ondas de choque para os dois lados
            const velocidadeOnda = this.estaNaFase2() ? 6 : 5;

            som.explosao();

            this.criarOnda(this.x - this.largura / 2, -1, velocidadeOnda);
            this.criarOnda(this.x + this.largura / 2, 1, velocidadeOnda);

            this.mudarEstado('impacto');
        }
    }

    estadoImpacto(rapidez, posicaoJogador) {

        // Fica um momento no chão (boa altura para levar tiros!)
        const duracao = 1.8 / rapidez;

        if (this.tempoEstado < duracao) {
            return;
        }

        this.escolherNovaPosicao(posicaoJogador);
        this.mudarEstado('mover');
    }

    estadoMorrer(delta) {

        const duracao = 1.6;
        const t = Math.min(1, this.tempoEstado / duracao);

        // Tremer e piscar
        this.objeto.position.x =
            this.x + (Math.random() - 0.5) * 0.3 * (1 - t);

        this.objeto.position.y =
            this.y + (Math.random() - 0.5) * 0.3 * (1 - t);

        const piscar = Math.floor(this.tempoEstado * 16) % 2 === 0;

        this.materialCorpo.color.setHex(COR_CORPO_FASE2);
        this.materialBrilho.opacity = piscar ? 0.8 : 0;
        this.materialOlho.opacity = 0;

        const escala = 1 - t * 0.9;
        this.objeto.scale.set(escala, escala, 1);
        this.objeto.rotation.z = t * 1.5;

        if (t >= 1) {

            this.cena.remove(this.objeto);
            this.estado = 'derrotado';
            this.hud.style.display = 'none';

            if (this.aoSerDerrotado) {
                this.aoSerDerrotado();
            }
        }
    }

    // ====================================
    // VISUAL A CADA FRAME
    // ====================================

    atualizarVisual(delta, posicaoJogador) {

        if (this.estado === 'morrer' || this.estado === 'derrotado') {
            return;
        }

        this.objeto.position.x = this.x;
        this.objeto.position.y = this.y;

        // Virar para o lado do jogador
        if (posicaoJogador) {
            this.visual.scale.x = posicaoJogador.x < this.x ? -1 : 1;
        }

        // Na fase 2 fica avermelhado
        const fase2 = this.estaNaFase2();

        this.materialCorpo.color.setHex(
            fase2 ? COR_CORPO_FASE2 : this.corCorpo
        );

        // Olho pisca a laranja antes de atacar
        let opacidadeOlho = 0;

        if (this.estado === 'aviso') {

            const piscar =
                Math.floor(this.tempoEstado * 12) % 2 === 0;

            opacidadeOlho = piscar ? 0.9 : 0;

            // Pequeno tremor
            this.objeto.position.x += (Math.random() - 0.5) * 0.08;
        }

        this.materialOlho.opacity = opacidadeOlho;

        // Piscar a branco quando leva dano
        if (this.tempoDano > 0) {
            this.tempoDano -= delta;
            this.materialBrilho.opacity = 0.6;
        } else {
            this.materialBrilho.opacity = 0;
        }
    }

    // ====================================
    // PROJÉTEIS
    // ====================================

    criarProjetil(origem, alvo, velocidade, desvioAngulo) {

        const dx = alvo.x - origem.x;
        const dy = alvo.y - origem.y;

        const angulo = Math.atan2(dy, dx) + desvioAngulo;

        const objeto = new THREE.Mesh(
            this.geometriaProjetil,
            new THREE.MeshBasicMaterial({
                color: this.estaNaFase2() ? 0xff304f : 0xff8a3d
            })
        );

        objeto.position.set(origem.x, origem.y, 1.1);

        this.cena.add(objeto);

        this.projeteis.push({
            objeto,
            vx: Math.cos(angulo) * velocidade,
            vy: Math.sin(angulo) * velocidade,
            tempo: 0
        });
    }

    atualizarProjeteis(delta, posicaoJogador, gameManager) {

        for (let i = this.projeteis.length - 1; i >= 0; i--) {

            const projetil = this.projeteis[i];
            const posicao = projetil.objeto.position;

            posicao.x += projetil.vx * delta;
            posicao.y += projetil.vy * delta;

            projetil.tempo += delta;

            // Pulsar
            const escala = 1 + Math.sin(projetil.tempo * 20) * 0.15;
            projetil.objeto.scale.set(escala, escala, 1);

            const acertou =
                posicaoJogador &&
                Math.abs(posicao.x - posicaoJogador.x) < 0.45 + 0.15 &&
                Math.abs(posicao.y - posicaoJogador.y) < 0.55 + 0.15;

            if (acertou) {
                gameManager.receberDano();
            }

            const foraDoMapa =
                projetil.tempo > 4 ||
                posicao.y < this.yChao ||
                posicao.x < this.limiteEsquerdo - 1 ||
                posicao.x > this.limiteDireito + 1;

            if (acertou || foraDoMapa) {
                this.cena.remove(projetil.objeto);
                projetil.objeto.material.dispose();
                this.projeteis.splice(i, 1);
            }
        }
    }

    // ====================================
    // ONDAS DE CHOQUE (saltar por cima!)
    // ====================================

    criarOnda(x, direcao, velocidade) {

        const objeto = new THREE.Mesh(
            this.geometriaOnda,
            new THREE.MeshBasicMaterial({
                color: 0xffa500,
                transparent: true,
                opacity: 0.9
            })
        );

        objeto.position.set(x, this.yChao + 0.275, 1.0);

        this.cena.add(objeto);

        this.ondas.push({
            objeto,
            direcao,
            velocidade,
            tempo: 0
        });
    }

    atualizarOndas(delta, posicaoJogador, gameManager) {

        for (let i = this.ondas.length - 1; i >= 0; i--) {

            const onda = this.ondas[i];
            const posicao = onda.objeto.position;

            posicao.x += onda.direcao * onda.velocidade * delta;
            onda.tempo += delta;

            // Tremeluzir
            onda.objeto.scale.y = 1 + Math.sin(onda.tempo * 30) * 0.2;

            const acertou =
                posicaoJogador &&
                Math.abs(posicao.x - posicaoJogador.x) < 0.45 + 0.2 &&
                Math.abs(posicao.y - posicaoJogador.y) < 0.55 + 0.25;

            if (acertou) {
                gameManager.receberDano();
            }

            const fora =
                posicao.x < this.limiteEsquerdo ||
                posicao.x > this.limiteDireito;

            if (fora) {
                this.cena.remove(onda.objeto);
                onda.objeto.material.dispose();
                this.ondas.splice(i, 1);
            }
        }
    }

    // ====================================
    // DANO
    // ====================================

    receberDano(dano) {

        if (!this.ativo) return;

        this.vida -= dano;
        this.tempoDano = 0.1;

        this.atualizarHUD();

        if (this.vida <= 0) {
            this.morrer();
        }
    }

    morrer() {

        this.vida = 0;
        this.ativo = false;
        this.derrotado = true;

        this.atualizarHUD();
        this.limparAtaques();

        som.explosaoGrande();

        this.mudarEstado('morrer');
    }
}
