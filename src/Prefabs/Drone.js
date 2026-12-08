import * as THREE from 'three';
import som from '../Scripts/AudioManager.js';

// ========================================
// IMAGEM DO DRONE (carregada uma só vez)
// Também é usada pela Drone-Mãe (DroneBoss.js)
// ========================================

let texturaDrone = null;

export function obterTexturaDrone() {

    if (!texturaDrone) {

        texturaDrone = new THREE.TextureLoader().load(
            'assets/images/drone.png'
        );

        texturaDrone.colorSpace = THREE.SRGBColorSpace;
    }

    return texturaDrone;
}

// ========================================
// DRONE DE SEGURANÇA (Nível 2)
// ----------------------------------------
// - Voa de um lado para o outro e sobe/desce
// - Quando o jogador está perto, dispara
//   projéteis apontados a ele
// - Tem vida e barra de vida, como o Enemy
//
// Estados de animação:
//   voar     -> balança e vira-se para o jogador
//   avisar   -> o olho pisca a laranja antes de disparar
//   dano     -> pisca a branco
//   morrer   -> cai a rodar e desaparece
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
        this.largura = 0.95;
        this.altura = 0.65;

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

        // Grupo que vira para o lado do jogador
        this.visual = new THREE.Group();

        // Imagem do drone (proporção 640 x 404)
        this.larguraImagem = 1.15;
        this.alturaImagem = this.larguraImagem * (404 / 640);

        const geometria = new THREE.PlaneGeometry(
            this.larguraImagem,
            this.alturaImagem
        );

        this.materialCorpo = new THREE.MeshBasicMaterial({
            map: obterTexturaDrone(),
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

        // Luz laranja no olho (aviso antes de disparar)
        this.materialAviso = new THREE.MeshBasicMaterial({
            color: 0xffa500,
            transparent: true,
            opacity: 0
        });

        this.aviso = new THREE.Mesh(
            new THREE.CircleGeometry(this.larguraImagem * 0.06, 16),
            this.materialAviso
        );

        this.aviso.position.set(
            this.larguraImagem * 0.149,
            -this.alturaImagem * 0.045,
            0.02
        );

        this.visual.add(imagem, brilho, this.aviso);

        // Barra de vida (não vira com o drone)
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
            this.visual,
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

                this.materialAviso.opacity = 0;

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

        // Pequeno balanço enquanto voa
        this.visual.rotation.z = Math.sin(this.tempo * 3) * 0.08;

        // Virar para o lado do jogador
        const dx = posicaoJogador.x - this.x;
        const dy = posicaoJogador.y - this.y;
        const distancia = Math.hypot(dx, dy);

        this.direcao = dx < 0 ? -1 : 1;
        this.visual.scale.x = this.direcao;

        // Piscar o olho a laranja antes de disparar
        this.tempoDisparo -= delta;

        const aAvisar =
            distancia < this.alcance &&
            this.tempoDisparo < 0.4;

        this.materialAviso.opacity =
            aAvisar && Math.floor(this.tempo * 14) % 2 === 0
                ? 0.9
                : 0;

        if (distancia < this.alcance && this.tempoDisparo <= 0) {

            this.disparar(posicaoJogador);
            this.tempoDisparo = this.intervaloDisparo;
        }

        // Piscar a branco quando leva dano
        if (this.tempoDano > 0) {
            this.tempoDano -= delta;
            this.materialBrilho.opacity = 0.7;
        } else {
            this.materialBrilho.opacity = 0;
        }
    }

    // ====================================
    // PROJÉTEIS
    // ====================================

    disparar(alvo) {

        som.disparoInimigo();

        const objeto = new THREE.Mesh(
            this.geometriaProjetil,
            new THREE.MeshBasicMaterial({ color: 0xff8a3d })
        );

        // Sair da ponta da arma (por baixo do drone)
        const origemX = this.x +
            (this.direcao ?? 1) * this.larguraImagem * 0.18;

        const origemY = this.y - this.alturaImagem * 0.42;

        objeto.position.set(origemX, origemY, 1.1);

        this.cena.add(objeto);

        const dx = alvo.x - origemX;
        const dy = alvo.y - origemY;
        const distancia = Math.hypot(dx, dy) || 1;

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
