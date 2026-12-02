import * as THREE from 'three';

// ========================================
// LASER DE SEGURANÇA
// ----------------------------------------
// Feixe vermelho vertical com um emissor em cada ponta:
//   - em baixo: laser_base.png (lente virada para cima)
//   - em cima:  laser_topo.png (lente virada para baixo)
// Os emissores ficam sempre visíveis; só o feixe liga e desliga.
// ========================================

const loader = new THREE.TextureLoader();

function carregar(caminho) {

    const textura = loader.load(caminho);
    textura.colorSpace = THREE.SRGBColorSpace;

    return textura;
}

// Texturas partilhadas por todos os lasers
const texturaBase = carregar('/assets/images/laser_base.png');
const texturaTopo = carregar('/assets/images/laser_topo.png');

// Largura dos emissores (a altura segue a proporção da imagem)
const LARGURA_EMISSOR = 0.9;
const ALTURA_BASE = LARGURA_EMISSOR * (133 / 256);
const ALTURA_TOPO = LARGURA_EMISSOR * (138 / 256);

function criarEmissor(cena, textura, x, y, altura) {

    const objeto = new THREE.Mesh(
        new THREE.PlaneGeometry(LARGURA_EMISSOR, altura),
        new THREE.MeshBasicMaterial({
            map: textura,
            transparent: true,
            depthWrite: false
        })
    );

    // À frente do feixe, para tapar as pontas
    objeto.position.set(x, y, 0.95);

    cena.add(objeto);

    return objeto;
}

// x, y    -> centro do feixe
// altura  -> comprimento do feixe
// atraso  -> desfasamento do ciclo liga/desliga
export function criarLaser(cena, x, y, altura, atraso = 0) {

    const objeto = new THREE.Mesh(
        new THREE.PlaneGeometry(
            0.15,
            altura
        ),
        new THREE.MeshBasicMaterial({
            color: 0xff304f,
            transparent: true,
            opacity: 0.85,
            depthWrite: false
        })
    );

    objeto.position.set(x, y, 0.9);

    cena.add(objeto);

    const fundo = y - altura / 2;
    const topo = y + altura / 2;

    // Emissor de baixo assente na ponta inferior do feixe
    const emissorBase = criarEmissor(
        cena,
        texturaBase,
        x,
        fundo + ALTURA_BASE / 2,
        ALTURA_BASE
    );

    // Emissor de cima pendurado na ponta superior do feixe
    const emissorTopo = criarEmissor(
        cena,
        texturaTopo,
        x,
        topo + ALTURA_TOPO / 2 - 0.08,
        ALTURA_TOPO
    );

    return {
        x,
        y,
        altura,
        atraso,
        objeto,
        emissorBase,
        emissorTopo
    };
}
