import * as THREE from 'three';

// ========================================
// DRONE DE SEGURANÇA (Nível 2)
// ----------------------------------------
// - Voa de um lado para o outro e sobe/desce
// - Quando o jogador está perto, dispara
//   projéteis apontados a ele
// - Tem vida e barra de vida, como o Enemy
// ========================================

export default class Drone {

    constructor(
        cena,
        x,
        y,
        distanciaPatrulha = 2.5,
        vidaMaxima = 3
    ) {

        this.cena = cena;

        this.xInicial = x;
        this.yInicial = y;

        this.x = x;
        this.y = y;

        // Usados pelo BulletManager e GameManager
        this.largura = 0.8;
        this.altura = 0.6;

        this.vidaMaxima = vidaMaxima;
        this.vida = vidaMaxima;
        this.ativo = true;

        this.distanciaPatrulha = distanciaPatrulha;

        // Ataque
        this.alcance = 7;
        this.intervaloDisparo = 2.2;
        this.velocidadeProjetil = 5;
        this.tempoDisparo = 1 + Math.random();

        this.tempo = Math.random() * 10;
        this.tempoDano = 0;
        this.tempoMorte = 0;

        this.projeteis = [];

        this.criarVisual();
    }

    // ====================================
    // VISUAL
    // ====================================

    criarVisual() {

        this.objeto = new THREE.Group();

        this.materialCorpo = new THREE.MeshBasicMaterial({
            color: 0x3a4a63,
            transparent: true
        });

        // Corpo
        const corpo = new THREE.Mesh(
            new THREE.CircleGeometry(0.35, 24),
            this.materialCorpo
        );

        corpo.scale.y = 0.75;

        // Olho
        this.materialOlho = new THREE.MeshBasicMaterial({
            color: 0xff304f
        });

        this.olho = new THREE.Mesh(
            new THREE.CircleGeometry(0.11, 16),
            this.materialOlho
        );

        this.olho.position.z = 0.02;

        // Hélices
        this.helices = [];

        for (const lado of [-1, 1]) {

            const helice = new THREE.Mesh(
                new THREE.PlaneGeometry(0.5, 0.06),
                new THREE.MeshBasicMaterial({ color: 0x9aa6b8 })
            );

            helice.position.set(lado * 0.35, 0.32, 0.01);

            this.helices.push(helice);
        }

        // Barra de vida
        this.larguraBarra = 0.8;

        this.barraFundo = new THREE.Mesh(
            new THREE.PlaneGeometry(this.larguraBarra + 0.06, 0.14),
            new THREE.MeshBasicMaterial({ color: 0x111111 })
        );

        this.barraFundo.position.set(0, 0.6, 0.2);

        this.barraVida = new THREE.Mesh(
            new THREE.PlaneGeometry(this.larguraBarra, 0.08),
            new THREE.MeshBasicMaterial({ color: 0x3dff6e })
        );

        this.barraVida.position.set(0, 0.6, 0.25);

        this.objeto.add(
            corpo,
            this.olho,
            ...this.helices,
            this.barraFundo,
            this.barraVida
        );

        this.atualizarBarraVida();

        this.objeto.position.set(this.x, this.y, 0.65);

        this.cena.add(this.objeto);

        this.geometriaProjetil = new THREE.CircleGeometry(0.14, 16);
    }

    atualizarBarraVida() {

        const percentagem = Math.max(0, this.vida / this.vidaMaxima);

        this.barraVida.scale.x = Math.max(0.0001, percentagem);
        this.barraVida.position.x =
            -this.larguraBarra * (1 - percentagem) / 2;

        let cor = 0x3dff6e;

        if (percentagem <= 0.34) {
            cor = 0xff3b3b;
        } else if (percentagem <= 0.67) {
            cor = 0xffd447;
        }

        this.barraVida.material.color.setHex(cor);

        const visivel = percentagem < 1 && this.ativo;
        this.barraFundo.visible = visivel;
        this.barraVida.visible = visivel;
    }

    // ====================================
    // ATUALIZAÇÃO
    // ====================================

    atualizar(delta, posicaoJogador, gameManager) {

        // Os projéteis continuam mesmo depois de o drone morrer
        this.atualizarProjeteis(delta, posicaoJogador, gameManager);

        if (!this.ativo) {

            // Cair e desaparecer
            if (this.tempoMorte > 0) {

                this.tempoMorte -= delta;

                this.objeto.position.y -= 4 * delta;
                this.objeto.rotation.z += 8 * delta;
                this.materialCorpo.opacity =
                    Math.max(0, this.tempoMorte / 0.6);

                if (this.tempoMorte <= 0) {
                    this.cena.remove(this.objeto);
                }
            }

            return;
        }

        this.tempo += delta;

        // Patrulha horizontal + subir/descer
        this.x = this.xInicial +
            Math.sin(this.tempo * 0.8) * this.distanciaPatrulha;

        this.y = this.yInicial +
            Math.sin(this.tempo * 1.6) * 0.6;

        this.objeto.position.set(this.x, this.y, 0.65);

        // Hélices a "rodar"
        for (const helice of this.helices) {
            helice.scale.x = 0.4 + Math.abs(Math.sin(this.tempo * 30));
        }

        // Olho segue o jogador
        const dx = posicaoJogador.x - this.x;
        const dy = posicaoJogador.y - this.y;
        const distancia = Math.hypot(dx, dy);

        this.olho.position.x = (dx / (distancia || 1)) * 0.15;
        this.olho.position.y = (dy / (distancia || 1)) * 0.08;

        // Piscar antes de disparar
        this.tempoDisparo -= delta;

        const aAvisar =
            distancia < this.alcance &&
            this.tempoDisparo < 0.4;

        this.materialOlho.color.setHex(
            aAvisar && Math.floor(this.tempo * 14) % 2 === 0
                ? 0xffa500
                : 0xff304f
        );

        if (distancia < this.alcance && this.tempoDisparo <= 0) {

            this.disparar(posicaoJogador);
            this.tempoDisparo = this.intervaloDisparo;
        }

        // Piscar a branco quando leva dano
        if (this.tempoDano > 0) {
            this.tempoDano -= delta;
            this.materialCorpo.color.setHex(0xffffff);
        } else {
            this.materialCorpo.color.setHex(0x3a4a63);
        }
    }

    // ====================================
    // PROJÉTEIS
    // ====================================

    disparar(alvo) {

        const dx = alvo.x - this.x;
        const dy = alvo.y - this.y;
        const distancia = Math.hypot(dx, dy) || 1;

        const objeto = new THREE.Mesh(
            this.geometriaProjetil,
            new THREE.MeshBasicMaterial({ color: 0xff8a3d })
        );

        objeto.position.set(this.x, this.y, 1.1);

        this.cena.add(objeto);

        this.projeteis.push({
            objeto,
            vx: (dx / distancia) * this.velocidadeProjetil,
            vy: (dy / distancia) * this.velocidadeProjetil,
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

            const acertou =
                Math.abs(posicao.x - posicaoJogador.x) < 0.45 + 0.1 &&
                Math.abs(posicao.y - posicaoJogador.y) < 0.55 + 0.1;

            if (acertou) {
                gameManager.receberDano();
            }

            if (acertou || projetil.tempo > 3 || posicao.y < -4) {
                this.removerProjetil(i);
            }
        }
    }

    removerProjetil(indice) {

        const projetil = this.projeteis[indice];

        this.cena.remove(projetil.objeto);
        projetil.objeto.material.dispose();

        this.projeteis.splice(indice, 1);
    }

    limparProjeteis() {

        for (let i = this.projeteis.length - 1; i >= 0; i--) {
            this.removerProjetil(i);
        }
    }

    // ====================================
    // DANO
    // ====================================

    receberDano(dano) {

        if (!this.ativo) return;

        this.vida -= dano;
        this.tempoDano = 0.12;

        this.atualizarBarraVida();

        if (this.vida <= 0) {
            this.morrer();
        }
    }

    morrer() {

        this.ativo = false;
        this.tempoMorte = 0.6;

        this.atualizarBarraVida();
    }
}
