import * as THREE from 'three';

import Drone from './Drone.js';

// ========================================
// BOSS DO NÍVEL 2 - "DRONE-MÃE"
// ----------------------------------------
// Uma nave grande que controla os drones.
//
// Ataques (em rotação):
//   drones    -> lança drones pequenos que disparam
//   bombas    -> larga bombas que explodem no chão
//   mergulho  -> desce a pique até ao jogador
//                (é a melhor altura para lhe dar tiros!)
//
// Fase 2 (vida <= 50%): mais rápida, mais bombas
// e pode ter mais drones ao mesmo tempo.
//
// Tem a mesma "interface" do Boss do Nível 1
// (x, y, largura, altura, ativo, receberDano...),
// por isso funciona com o BulletManager e GameManager.
// ========================================

const COR_CORPO = 0x34405a;
const COR_CORPO_FASE2 = 0x5a2234;
const COR_LUZ = 0x00e5ff;
const COR_LUZ_FASE2 = 0xff304f;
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
        this.largura = 3.0;
        this.altura = 1.3;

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
        this.ataques = ['drones', 'bombas', 'mergulho'];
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

        // Corpo em forma de disco
        this.materialCorpo = new THREE.MeshBasicMaterial({
            color: COR_CORPO,
            transparent: true
        });

        const contorno = new THREE.Mesh(
            new THREE.CircleGeometry(1.6, 40),
            new THREE.MeshBasicMaterial({ color: 0x111622 })
        );

        contorno.scale.y = 0.42;
        contorno.position.z = -0.01;

        const corpo = new THREE.Mesh(
            new THREE.CircleGeometry(1.5, 40),
            this.materialCorpo
        );

        corpo.scale.y = 0.38;

        // Cúpula em cima
        const cupula = new THREE.Mesh(
            new THREE.CircleGeometry(0.6, 32, 0, Math.PI),
            new THREE.MeshBasicMaterial({
                color: 0x7fd8ff,
                transparent: true,
                opacity: 0.55
            })
        );

        cupula.position.set(0, 0.35, -0.02);

        // Olho central
        this.materialOlho = new THREE.MeshBasicMaterial({
            color: COR_LUZ
        });

        this.olho = new THREE.Mesh(
            new THREE.CircleGeometry(0.22, 24),
            this.materialOlho
        );

        this.olho.position.set(0, 0, 0.03);

        const aroOlho = new THREE.Mesh(
            new THREE.CircleGeometry(0.3, 24),
            new THREE.MeshBasicMaterial({ color: 0x0b0b14 })
        );

        aroOlho.position.set(0, 0, 0.02);

        // Luzes à volta do disco
        this.luzes = [];

        for (let i = 0; i < 6; i++) {

            const luz = new THREE.Mesh(
                new THREE.CircleGeometry(0.07, 12),
                new THREE.MeshBasicMaterial({ color: COR_LUZ })
            );

            const posX = -1.15 + i * 0.46;

            // Saltar as luzes que ficam por cima do olho
            if (Math.abs(posX) < 0.35) {
                continue;
            }

            luz.position.set(posX, -0.05, 0.03);

            this.luzes.push(luz);
        }

        // Hélices em cima (uma de cada lado)
        this.helices = [];

        for (const lado of [-1, 1]) {

            const suporte = new THREE.Mesh(
                new THREE.PlaneGeometry(0.08, 0.35),
                new THREE.MeshBasicMaterial({ color: 0x9aa6b8 })
            );

            suporte.position.set(lado * 1.05, 0.55, -0.01);

            const helice = new THREE.Mesh(
                new THREE.PlaneGeometry(1.0, 0.08),
                new THREE.MeshBasicMaterial({ color: 0xc8d5e8 })
            );

            helice.position.set(lado * 1.05, 0.73, 0);

            this.helices.push(helice);
            this.objeto.add(suporte);
        }

        // Escotilha por baixo (abre quando lança drones)
        this.materialEscotilha = new THREE.MeshBasicMaterial({
            color: 0x0b0b14
        });

        this.escotilha = new THREE.Mesh(
            new THREE.PlaneGeometry(0.7, 0.16),
            this.materialEscotilha
        );

        this.escotilha.position.set(0, -0.5, 0.02);

        this.objeto.add(
            contorno,
            corpo,
            cupula,
            aroOlho,
            this.olho,
            this.escotilha,
            ...this.luzes,
            ...this.helices
        );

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

            // Parada, com as luzes apagadas
            this.objeto.position.y =
                this.yVoo + Math.sin(this.tempo * 1.5) * 0.05;

            this.materialOlho.color.setHex(0x0d3a44);

            for (const luz of this.luzes) {
                luz.visible = false;
            }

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

        // Abre a escotilha e lança os drones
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

        this.criarBomba(this.x, this.y - 0.5);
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

        this.materialCorpo.color.setHex(
            piscar ? 0xffffff : COR_CORPO_FASE2
        );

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

        // Hélices a rodar
        for (const helice of this.helices) {
            helice.scale.x = 0.3 + Math.abs(Math.sin(this.tempo * 25));
        }

        // Olho segue o jogador
        if (posicaoJogador) {

            const dx = posicaoJogador.x - this.x;
            const dy = posicaoJogador.y - this.y;
            const distancia = Math.hypot(dx, dy) || 1;

            this.olho.position.x = (dx / distancia) * 0.09;
            this.olho.position.y = (dy / distancia) * 0.06;
        }

        const fase2 = this.estaNaFase2();

        let corCorpo = fase2 ? COR_CORPO_FASE2 : COR_CORPO;
        let corOlho = fase2 ? COR_LUZ_FASE2 : COR_LUZ;

        // Luzes à volta a acender em sequência
        const luzAcesa = Math.floor(this.tempo * (fase2 ? 12 : 6)) %
            this.luzes.length;

        this.luzes.forEach((luz, indice) => {
            luz.visible = true;
            luz.material.color.setHex(
                indice === luzAcesa ? 0xffffff : corOlho
            );
        });

        if (this.estado === 'aviso') {

            const piscar =
                Math.floor(this.tempoEstado * 12) % 2 === 0;

            corOlho = piscar ? COR_AVISO : 0xffffff;

            this.objeto.position.x += (Math.random() - 0.5) * 0.08;
        }

        // Tremer enquanto está no chão no mergulho
        if (this.estado === 'mergulho') {
            this.objeto.position.x += (Math.random() - 0.5) * 0.06;
        }

        // Escotilha acende quando lança drones
        this.materialEscotilha.color.setHex(
            this.estado === 'drones' ? COR_AVISO : 0x0b0b14
        );

        if (this.tempoDano > 0) {
            this.tempoDano -= delta;
            corCorpo = 0xffffff;
        }

        this.materialCorpo.color.setHex(corCorpo);
        this.materialOlho.color.setHex(corOlho);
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

        this.mudarEstado('morrer');
    }
}
