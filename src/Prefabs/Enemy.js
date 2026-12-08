import * as THREE from 'three';

// Imagem do robô terrestre (carregada uma só vez para todos)
let texturaRobo = null;

function obterTexturaRobo() {

    if (!texturaRobo) {

        texturaRobo = new THREE.TextureLoader().load(
            'assets/images/robo_terrestre.png'
        );

        texturaRobo.colorSpace = THREE.SRGBColorSpace;
    }

    return texturaRobo;
}

export default class Enemy {

    constructor(scene, x, y, distanciaPatrulha = 1.8, vidaMaxima = 3) {

        this.scene = scene;

        this.x = x;
        this.y = y;

        // Tamanho usado para as colisões (tiros e contacto)
        this.largura = 1.1;
        this.altura = 1.0;

        this.vidaMaxima = vidaMaxima;
        this.vida = vidaMaxima;
        this.ativo = true;

        this.velocidade = 1.5;
        this.direcao = -1;

        this.limiteEsquerdo = x - distanciaPatrulha;
        this.limiteDireito = x + distanciaPatrulha;

        this.tempo = 0;

        // Estado de animação atual (ver atualizar)
        this.estado = 'patrulhar';
        this.tempoEstado = 0;
        this.virou = false;

        // Escala usada nas animações de virar
        this.escalaX = 1;
        this.escalaY = 1;

        // Grupo principal (posição)
        this.objeto = new THREE.Group();

        // Grupo do corpo (vira conforme a direção)
        this.visual = new THREE.Group();
        this.objeto.add(this.visual);

        // Imagem do robô (proporção 512 x 444)
        const larguraImagem = 1.3;
        const alturaImagem = larguraImagem * (444 / 512);

        const geometria = new THREE.PlaneGeometry(
            larguraImagem,
            alturaImagem
        );

        this.materialCorpo = new THREE.MeshBasicMaterial({
            map: obterTexturaRobo(),
            transparent: true,
            depthWrite: false
        });

        this.corpo = new THREE.Mesh(geometria, this.materialCorpo);

        // Cópia por cima, a branco, para piscar quando leva dano
        this.materialBrilho = new THREE.MeshBasicMaterial({
            map: obterTexturaRobo(),
            color: 0xffffff,
            transparent: true,
            opacity: 0,
            blending: THREE.AdditiveBlending,
            depthWrite: false
        });

        const brilho = new THREE.Mesh(geometria, this.materialBrilho);
        brilho.position.z = 0.01;

        // Assentar as lagartas no chão (o chão está 0.5 abaixo de y)
        const ajusteY = -0.5 + alturaImagem / 2;

        this.corpo.position.y = ajusteY;
        brilho.position.y = ajusteY;

        this.visual.add(this.corpo, brilho);

        // A barra de vida fica por cima da cabeça
        this.alturaBarra = ajusteY + alturaImagem / 2 + 0.12;

        // ====================================
        // BARRA DE VIDA (não vira com o corpo)
        // ====================================

        this.larguraBarra = 0.9;

        this.barraFundo = new THREE.Mesh(
            new THREE.PlaneGeometry(this.larguraBarra + 0.06, 0.16),
            new THREE.MeshBasicMaterial({ color: 0x111111 })
        );

        this.barraFundo.position.set(0, this.alturaBarra, 0.2);

        this.barraVida = new THREE.Mesh(
            new THREE.PlaneGeometry(this.larguraBarra, 0.1),
            new THREE.MeshBasicMaterial({ color: 0x3dff6e })
        );

        this.barraVida.position.set(0, this.alturaBarra, 0.25);

        this.objeto.add(this.barraFundo, this.barraVida);

        this.atualizarBarraVida();

        this.objeto.position.set(x, y, 0.6);
        this.scene.add(this.objeto);
    }

    // ====================================
    // BARRA DE VIDA
    // ====================================

    atualizarBarraVida() {

        const percentagem = Math.max(0, this.vida / this.vidaMaxima);

        // Encolher a barra a partir da esquerda
        this.barraVida.scale.x = Math.max(0.0001, percentagem);
        this.barraVida.position.x =
            -this.larguraBarra * (1 - percentagem) / 2;

        // Verde -> amarelo -> vermelho
        let cor = 0x3dff6e;

        if (percentagem <= 0.34) {
            cor = 0xff3b3b;
        } else if (percentagem <= 0.67) {
            cor = 0xffd447;
        }

        this.barraVida.material.color.setHex(cor);

        // Só mostrar a barra depois do primeiro dano
        const visivel = percentagem < 1;
        this.barraFundo.visible = visivel;
        this.barraVida.visible = visivel;
    }

    // ====================================
    // ESTADOS DE ANIMAÇÃO
    // ------------------------------------
    // patrulhar -> anda e vibra (motor ligado), inclinado para a frente
    // virar     -> para no fim do caminho e "encolhe" ao dar a volta
    // dano      -> recua um pouco e pisca a branco
    // morrer    -> encolhe e desaparece
    // ====================================

    mudarEstado(novoEstado) {
        this.estado = novoEstado;
        this.tempoEstado = 0;
        this.virou = false;
    }

    atualizar(delta) {

        this.tempo += delta;
        this.tempoEstado += delta;

        switch (this.estado) {

            case 'patrulhar':
                this.estadoPatrulhar(delta);
                break;

            case 'virar':
                this.estadoVirar();
                break;

            case 'dano':
                this.estadoDano(delta);
                break;

            case 'morrer':
                this.estadoMorrer(delta);
                return;

            default:
                // 'morto': já não está na cena
                return;
        }

        this.objeto.position.x = this.x;
        this.visual.scale.x = this.direcao * this.escalaX;
        this.visual.scale.y = this.escalaY;

        // Piscar a branco quando leva dano
        this.materialBrilho.opacity = this.estado === 'dano' ? 0.7 : 0;
    }

    estadoPatrulhar(delta) {

        this.x += this.direcao * this.velocidade * delta;

        // Chegou ao fim do caminho: parar e dar a volta
        if (this.x <= this.limiteEsquerdo || this.x >= this.limiteDireito) {

            this.x = THREE.MathUtils.clamp(
                this.x,
                this.limiteEsquerdo,
                this.limiteDireito
            );

            this.mudarEstado('virar');
            return;
        }

        // Vibração do motor e inclinação para a frente
        this.objeto.position.y =
            this.y + Math.abs(Math.sin(this.tempo * 18)) * 0.02;

        this.visual.rotation.z = -0.04 + Math.sin(this.tempo * 9) * 0.02;

        this.escalaX = 1;
        this.escalaY = 1;
    }

    estadoVirar() {

        const duracao = 0.35;
        const t = Math.min(1, this.tempoEstado / duracao);

        // Encolhe na horizontal a meio da volta e troca de lado
        this.escalaX = Math.abs(Math.cos(t * Math.PI));
        this.escalaY = 1 + Math.sin(t * Math.PI) * 0.06;

        this.visual.rotation.z = 0;
        this.objeto.position.y = this.y;

        if (t >= 0.5 && !this.virou) {
            this.direcao *= -1;
            this.virou = true;
        }

        if (t >= 1) {
            this.virou = false;
            this.mudarEstado('patrulhar');
        }
    }

    estadoDano(delta) {

        const duracao = 0.2;

        // Recuar para trás (empurrado pelo tiro)
        this.x = THREE.MathUtils.clamp(
            this.x - this.direcao * 1.5 * delta,
            this.limiteEsquerdo,
            this.limiteDireito
        );

        // Tremer e inclinar para trás
        this.visual.rotation.z = 0.12;
        this.objeto.position.y = this.y + (Math.random() - 0.5) * 0.04;

        this.escalaX = 1;
        this.escalaY = 1;

        if (this.tempoEstado >= duracao) {
            this.mudarEstado('patrulhar');
        }
    }

    estadoMorrer(delta) {

        const duracao = 0.35;
        const t = Math.max(0, 1 - this.tempoEstado / duracao);

        this.objeto.scale.set(t, t, 1);
        this.materialCorpo.opacity = t;
        this.visual.rotation.z += 6 * delta;

        if (t <= 0) {
            this.scene.remove(this.objeto);
            this.estado = 'morto';
        }
    }

    receberDano(dano) {

        if (!this.ativo) return;

        this.vida -= dano;

        this.atualizarBarraVida();

        if (this.vida <= 0) {
            this.morrer();
        } else {
            this.mudarEstado('dano');
        }
    }

    morrer() {

        this.ativo = false;
        this.mudarEstado('morrer');

        this.barraFundo.visible = false;
        this.barraVida.visible = false;
    }
}
