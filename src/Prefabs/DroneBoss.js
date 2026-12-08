import * as THREE from 'three';

import Drone, { obterTexturaDrone } from './Drone.js';
import som from '../Scripts/AudioManager.js';

// ========================================
// BOSS DO NÍVEL 2 - "DRONE-MÃE"
// ----------------------------------------
// Um drone gigante que controla os drones pequenos
// (usa a mesma imagem, maior: drone.png).
//
// Ataques (em rotação):
//   drones    -> lança drones pequenos que disparam
//   bombas    -> larga bombas que explodem no chão
//   mergulho  -> desce a pique até ao jogador
//                (desligado por defeito: opcoes.mergulho = true liga-o)
//                (é a melhor altura para lhe dar tiros!)
//
// Fase 2 (vida <= 50%): mais rápida, mais bombas
// e pode ter mais drones ao mesmo tempo.
//
// Tem a mesma "interface" do Boss do Nível 1
// (x, y, largura, altura, ativo, receberDano...),
// por isso funciona com o BulletManager e GameManager.
// ========================================

// Tinta aplicada à imagem do drone
const COR_NORMAL = 0xffffff;
const COR_FASE2 = 0xff8a8a;
const COR_ADORMECIDO = 0x6f7685;
const COR_AVISO = 0xffa500;

export default class DroneBoss {

    constructor(
        cena,
        x,
        yChao,
        limiteEsquerdo,
        limiteDireito,
        opcoes = {}
    ) {

        this.cena = cena;

        this.nome = opcoes.nome ?? 'DRONE-MÃE';
        this.vidaMaxima = opcoes.vidaMaxima ?? 25;
        this.vida = this.vidaMaxima;

        // Máximo de drones vivos ao mesmo tempo (fase 1 / fase 2)
        this.maxDrones = opcoes.maxDrones ?? 2;
        this.maxDronesFase2 = opcoes.maxDronesFase2 ?? 3;

        // Dimensões (usadas pelo BulletManager e GameManager)
        this.largura = 2.8;
        this.altura = 1.7;

        this.yChao = yChao;

        // Altura de ataque (alcançável a partir das plataformas)
        this.yAlto = 0.4;

        // Altura de viagem (passa por cima do jogador nas plataformas)
        this.yVoo = 1.6;

        // Altura do mergulho (quase no chão)
        this.yMergulho = yChao + this.altura / 2 + 0.25;

        this.x = x;
        this.y = this.yVoo;

        this.limiteEsquerdo = limiteEsquerdo;
        this.limiteDireito = limiteDireito;

        this.ativo = false;
        this.derrotado = false;

        this.estado = 'adormecido';
        this.tempoEstado = 0;
        this.tempo = 0;
        this.tempoDano = 0;

        this.alvoX = x;

        // Ordem dos ataques
        // O mergulho tornava o boss demasiado difícil,
        // por isso só é usado se opcoes.mergulho for true
        this.ataques = opcoes.mergulho
            ? ['drones', 'bombas', 'mergulho']
            : ['drones', 'bombas'];
        this.indiceAtaque = 0;

        // Bombas
        this.bombasRestantes = 0;
        this.tempoEntreBombas = 0;
        this.bombas = [];
        this.explosoes = [];

        // Mergulho
        this.mergulhoInicioX = x;
        this.mergulhoInicioY = this.yAlto;
        this.mergulhoAlvoX = x;

        // Drones lançados pela Drone-Mãe
        this.dronesFilhos = [];

        // Chamado sempre que cria um drone
        // (o nível usa isto para o juntar às listas de inimigos)
        this.aoCriarDrone = null;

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

        // Mesma imagem dos drones, mas maior (proporção 640 x 404)
        this.larguraImagem = 3.6;
        this.alturaImagem = this.larguraImagem * (404 / 640);

        const geometria = new THREE.PlaneGeometry(
            this.larguraImagem,
            this.alturaImagem
        );

        this.materialCorpo = new THREE.MeshBasicMaterial({
            map: obterTexturaDrone(),
            color: COR_ADORMECIDO,
            transparent: true,
            depthWrite: false
        });

        const imagem = new THREE.Mesh(geometria, this.materialCorpo);

        // Cópia por cima, a branco, para piscar quando leva dano
        this.materialBrilho = new THREE.MeshBasicMaterial({
            map: obterTexturaDrone(),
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
            new THREE.CircleGeometry(this.larguraImagem * 0.065, 24),
            this.materialOlho
        );

        olho.position.set(
            this.larguraImagem * 0.149,
            -this.alturaImagem * 0.045,
            0.02
        );

        this.visual.add(imagem, brilho, olho);
        this.objeto.add(this.visual);

        this.objeto.position.set(this.x, this.y, 0.7);

        this.cena.add(this.objeto);

        // Geometrias partilhadas
        this.geometriaBomba = new THREE.CircleGeometry(0.2, 16);
        this.geometriaExplosao = new THREE.RingGeometry(0.6, 1, 32);
    }

    criarHUD() {

        // Usa o mesmo estilo (#boss-hud) do boss do Nível 1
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

        const minimo = this.limiteEsquerdo + this.largura / 2 + 0.5;
        const maximo = this.limiteDireito - this.largura / 2 - 0.5;

        let alvo = THREE.MathUtils.randFloat(minimo, maximo);

        // Não ficar mesmo por cima do jogador
        if (
            posicaoJogador &&
            Math.abs(alvo - posicaoJogador.x) < 2.5
        ) {
            alvo = posicaoJogador.x < (minimo + maximo) / 2
                ? maximo
                : minimo;
        }

        this.alvoX = alvo;
    }

    dronesVivos() {
        return this.dronesFilhos.filter(drone => drone.ativo).length;
    }

    // Chamado quando o jogador perde uma vida e reaparece
    reiniciarAtaques() {

        this.limparAtaques();

        if (this.ativo) {

            this.y = this.yVoo;
            this.alvoX = this.limiteDireito - this.largura;
            this.mudarEstado('mover');
        }
    }

    limparAtaques() {

        for (const bomba of this.bombas) {
            this.cena.remove(bomba.objeto);
            bomba.objeto.material.dispose();
        }

        for (const explosao of this.explosoes) {
            this.cena.remove(explosao.objeto);
            explosao.objeto.material.dispose();
        }

        this.bombas = [];
        this.explosoes = [];
    }

    // ====================================
    // ATUALIZAÇÃO
    // ====================================

    atualizar(delta, posicaoJogador, gameManager) {

        this.tempo += delta;

        if (this.estado === 'adormecido') {

            // Parada e mais escura ("desligada")
            this.objeto.position.y =
                this.yVoo + Math.sin(this.tempo * 1.5) * 0.05;

            return;
        }

        this.tempoEstado += delta;

        const rapidez = this.estaNaFase2() ? 1.3 : 1;

        switch (this.estado) {

            case 'mover':
                this.estadoMover(delta, rapidez);
                break;

            case 'aviso':
                this.estadoAviso(rapidez, posicaoJogador);
                break;

            case 'drones':
                this.estadoDrones(rapidez, posicaoJogador);
                break;

            case 'bombas':
                this.estadoBombas(delta, rapidez, posicaoJogador);
                break;

            case 'mergulho':
                this.estadoMergulho(rapidez, posicaoJogador);
                break;

            case 'morrer':
                this.estadoMorrer();
                break;
        }

        this.atualizarBombas(delta, posicaoJogador, gameManager);
        this.atualizarExplosoes(delta);
        this.atualizarVisual(delta, posicaoJogador);
    }

    estadoMover(delta, rapidez) {

        const velocidade = 3.5 * rapidez;
        const diferenca = this.alvoX - this.x;

        this.x += Math.sign(diferenca) *
            Math.min(Math.abs(diferenca), velocidade * delta);

        // Subir suavemente até à altura de viagem
        const alvoY = this.yVoo + Math.sin(this.tempo * 2.5) * 0.15;
        this.y += (alvoY - this.y) * Math.min(1, delta * 3);

        const chegou = Math.abs(diferenca) < 0.05;

        if (
            (chegou && this.tempoEstado > 1.2 / rapidez) ||
            this.tempoEstado > 4
        ) {
            this.mudarEstado('aviso');
        }
    }

    estadoAviso(rapidez, posicaoJogador) {

        // Pisca e desce até à altura de ataque
        const duracao = 0.8 / rapidez;
        const k = Math.min(1, this.tempoEstado / duracao);

        this.y = THREE.MathUtils.lerp(this.yInicioAviso, this.yAlto, k);

        if (this.tempoEstado < duracao) {
            return;
        }

        let ataque = this.ataques[this.indiceAtaque];

        this.indiceAtaque =
            (this.indiceAtaque + 1) % this.ataques.length;

        const limite = this.estaNaFase2()
            ? this.maxDronesFase2
            : this.maxDrones;

        // Se já há drones suficientes, larga bombas
        if (ataque === 'drones' && this.dronesVivos() >= limite) {
            ataque = 'bombas';
        }

        if (ataque === 'bombas') {

            this.bombasRestantes = this.estaNaFase2() ? 5 : 3;
            this.tempoEntreBombas = 0;
        }

        if (ataque === 'mergulho') {

            this.mergulhoInicioX = this.x;
            this.mergulhoInicioY = this.y;

            this.mergulhoAlvoX = THREE.MathUtils.clamp(
                posicaoJogador.x,
                this.limiteEsquerdo + this.largura / 2,
                this.limiteDireito - this.largura / 2
            );
        }

        this.mudarEstado(ataque);
    }

    estadoDrones(rapidez, posicaoJogador) {

        // O olho brilha e lança os drones
        const duracao = 1.2 / rapidez;

        if (this.tempoEstado >= duracao * 0.4 && !this.lancouDrones) {

            this.lancouDrones = true;

            const limite = this.estaNaFase2()
                ? this.maxDronesFase2
                : this.maxDrones;

            const quantidade = Math.min(
                2,
                limite - this.dronesVivos()
            );

            for (let i = 0; i < quantidade; i++) {
                this.lancarDrone(i === 0 ? -1 : 1);
            }
        }

        if (this.tempoEstado >= duracao) {

            this.lancouDrones = false;
            this.escolherNovaPosicao(posicaoJogador);
            this.mudarEstado('mover');
        }
    }

    lancarDrone(lado) {

        som.disparoInimigo();

        const x = THREE.MathUtils.clamp(
            this.x + lado * 1.5,
            this.limiteEsquerdo + 2.5,
            this.limiteDireito - 2.5
        );

        const drone = new Drone(
            this.cena,
            x,
            -1.3,
            2,
            2
        );

        // Começar a patrulha a partir do sítio onde nasce
        drone.tempo = 0;
        drone.tempoDisparo = 1.5;

        this.dronesFilhos.push(drone);

        if (this.aoCriarDrone) {
            this.aoCriarDrone(drone);
        }
    }

    estadoBombas(delta, rapidez, posicaoJogador) {

        // Sobe e vai seguindo o jogador enquanto larga bombas
        this.y += (this.yVoo - this.y) * Math.min(1, delta * 4);

        const diferenca = posicaoJogador.x - this.x;

        this.x += Math.sign(diferenca) *
            Math.min(Math.abs(diferenca), 2.2 * rapidez * delta);

        this.x = THREE.MathUtils.clamp(
            this.x,
            this.limiteEsquerdo + this.largura / 2,
            this.limiteDireito - this.largura / 2
        );

        this.tempoEntreBombas -= delta;

        if (this.tempoEntreBombas > 0) {
            return;
        }

        if (this.bombasRestantes <= 0) {

            this.escolherNovaPosicao(posicaoJogador);
            this.mudarEstado('mover');
            return;
        }

        this.bombasRestantes--;
        this.tempoEntreBombas = 0.55 / rapidez;

        this.criarBomba(this.x, this.y - this.alturaImagem * 0.3);
    }

    estadoMergulho(rapidez, posicaoJogador) {

        const descida = 0.7 / rapidez;
        const noChao = 1.4 / rapidez;
        const subida = 0.8 / rapidez;

        const t = this.tempoEstado;

        if (t < descida) {

            // Descer a pique na direção do jogador
            const k = t / descida;

            this.x = THREE.MathUtils.lerp(
                this.mergulhoInicioX,
                this.mergulhoAlvoX,
                k
            );

            this.y = THREE.MathUtils.lerp(
                this.mergulhoInicioY,
                this.yMergulho,
                k * k
            );

        } else if (t < descida + noChao) {

            // Fica em baixo, a tremer (vulnerável)
            this.x = this.mergulhoAlvoX;
            this.y = this.yMergulho;

        } else if (t < descida + noChao + subida) {

            const k = (t - descida - noChao) / subida;

            this.y = THREE.MathUtils.lerp(
                this.yMergulho,
                this.yVoo,
                k
            );

        } else {

            this.escolherNovaPosicao(posicaoJogador);
            this.mudarEstado('mover');
        }
    }

    estadoMorrer() {

        const duracao = 1.8;
        const t = Math.min(1, this.tempoEstado / duracao);

        // Cair a rodar e a piscar
        this.y -= 0.03;

        this.objeto.position.x =
            this.x + (Math.random() - 0.5) * 0.3 * (1 - t);

        this.objeto.position.y = this.y;

        this.objeto.rotation.z = t * 2;

        const piscar = Math.floor(this.tempoEstado * 16) % 2 === 0;

        this.materialCorpo.color.setHex(COR_FASE2);
        this.materialBrilho.opacity = piscar ? 0.8 : 0;
        this.materialOlho.opacity = 0;

        const escala = 1 - t * 0.85;
        this.objeto.scale.set(escala, escala, 1);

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

        if (
            this.estado === 'morrer' ||
            this.estado === 'derrotado'
        ) {
            return;
        }

        this.objeto.position.x = this.x;
        this.objeto.position.y = this.y;

        // Pequeno balanço enquanto voa
        this.visual.rotation.z = Math.sin(this.tempo * 2) * 0.05;

        // Virar para o lado do jogador
        if (posicaoJogador) {
            this.visual.scale.x = posicaoJogador.x < this.x ? -1 : 1;
        }

        const fase2 = this.estaNaFase2();

        // Na fase 2 fica avermelhada
        this.materialCorpo.color.setHex(fase2 ? COR_FASE2 : COR_NORMAL);

        // Olho pisca a laranja antes de atacar
        let opacidadeOlho = 0;

        if (this.estado === 'aviso') {

            const piscar =
                Math.floor(this.tempoEstado * 12) % 2 === 0;

            opacidadeOlho = piscar ? 0.9 : 0;

            this.objeto.position.x += (Math.random() - 0.5) * 0.08;
        }

        // Olho a brilhar enquanto lança drones
        if (this.estado === 'drones') {
            opacidadeOlho = 0.6 + Math.sin(this.tempo * 20) * 0.3;
        }

        this.materialOlho.opacity = opacidadeOlho;

        // Tremer enquanto está no chão no mergulho
        if (this.estado === 'mergulho') {
            this.objeto.position.x += (Math.random() - 0.5) * 0.06;
        }

        // Piscar a branco quando leva dano
        if (this.tempoDano > 0) {
            this.tempoDano -= delta;
            this.materialBrilho.opacity = 0.6;
        } else {
            this.materialBrilho.opacity = 0;
        }
    }

    // ====================================
    // BOMBAS
    // ====================================

    criarBomba(x, y) {

        const objeto = new THREE.Mesh(
            this.geometriaBomba,
            new THREE.MeshBasicMaterial({ color: 0x222831 })
        );

        // Luz vermelha da bomba
        const luz = new THREE.Mesh(
            new THREE.CircleGeometry(0.07, 10),
            new THREE.MeshBasicMaterial({ color: 0xff304f })
        );

        luz.position.z = 0.01;
        objeto.add(luz);

        objeto.position.set(x, y, 1.05);

        this.cena.add(objeto);

        this.bombas.push({
            objeto,
            luz,
            vy: 0,
            tempo: 0
        });
    }

    atualizarBombas(delta, posicaoJogador, gameManager) {

        for (let i = this.bombas.length - 1; i >= 0; i--) {

            const bomba = this.bombas[i];
            const posicao = bomba.objeto.position;

            // Cair com gravidade
            bomba.vy -= 12 * delta;
            posicao.y += bomba.vy * delta;

            bomba.tempo += delta;

            bomba.luz.visible =
                Math.floor(bomba.tempo * 10) % 2 === 0;

            // Acertar diretamente no jogador
            const acertou =
                posicaoJogador &&
                Math.abs(posicao.x - posicaoJogador.x) < 0.45 + 0.2 &&
                Math.abs(posicao.y - posicaoJogador.y) < 0.55 + 0.2;

            const chegouAoChao = posicao.y <= this.yChao + 0.2;

            if (acertou || chegouAoChao) {

                this.criarExplosao(
                    posicao.x,
                    Math.max(posicao.y, this.yChao + 0.4),
                    posicaoJogador,
                    gameManager
                );

                this.cena.remove(bomba.objeto);
                bomba.objeto.material.dispose();
                bomba.luz.geometry.dispose();
                bomba.luz.material.dispose();

                this.bombas.splice(i, 1);
            }
        }
    }

    criarExplosao(x, y, posicaoJogador, gameManager) {

        som.explosao();

        const raio = 1.1;

        // Dano se o jogador estiver dentro da explosão
        if (posicaoJogador) {

            const distancia = Math.hypot(
                posicaoJogador.x - x,
                posicaoJogador.y - y
            );

            if (distancia < raio + 0.3) {
                gameManager.receberDano();
            }
        }

        const objeto = new THREE.Mesh(
            this.geometriaExplosao,
            new THREE.MeshBasicMaterial({
                color: 0xffa500,
                transparent: true,
                opacity: 0.9,
                side: THREE.DoubleSide
            })
        );

        objeto.position.set(x, y, 1.05);
        objeto.scale.set(0.3, 0.3, 1);

        this.cena.add(objeto);

        this.explosoes.push({
            objeto,
            raio,
            tempo: 0
        });
    }

    atualizarExplosoes(delta) {

        const duracao = 0.35;

        for (let i = this.explosoes.length - 1; i >= 0; i--) {

            const explosao = this.explosoes[i];

            explosao.tempo += delta;

            const t = explosao.tempo / duracao;
            const escala = 0.3 + t * explosao.raio;

            explosao.objeto.scale.set(escala, escala, 1);
            explosao.objeto.material.opacity = 0.9 * (1 - t);

            if (t >= 1) {
                this.cena.remove(explosao.objeto);
                explosao.objeto.material.dispose();
                this.explosoes.splice(i, 1);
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

        // Os drones lançados por ela também caem
        for (const drone of this.dronesFilhos) {

            drone.limparProjeteis();

            if (drone.ativo) {
                drone.morrer();
            }
        }

        som.explosaoGrande();

        this.mudarEstado('morrer');
    }
}
