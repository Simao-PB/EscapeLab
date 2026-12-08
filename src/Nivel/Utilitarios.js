import * as THREE from 'three';
import RAPIER from '@dimforge/rapier2d-compat';

// ========================================
// FUNÇÕES AUXILIARES
// Pequenas funções usadas por várias partes do nível.
// ========================================

const loader = new THREE.TextureLoader();

export function carregarTextura(caminho) {

    const textura = loader.load(
        caminho,
        undefined,
        undefined,
        (erro) => {
            console.error(`Não foi possível carregar: ${caminho}`, erro);
        }
    );

    textura.colorSpace = THREE.SRGBColorSpace;

    return textura;
}

// Retângulo de cor sólida (chão, ácido...)
export function criarRetangulo(
    cena, x, y, largura, altura, cor, z = 0, opacidade = 1
) {

    const objeto = new THREE.Mesh(
        new THREE.PlaneGeometry(largura, altura),
        new THREE.MeshBasicMaterial({
            color: cor,
            transparent: opacidade < 1,
            opacity: opacidade
        })
    );

    objeto.position.set(x, y, z);

    cena.add(objeto);

    return objeto;
}

// Colisor de física parado (chão, paredes, plataformas)
export function criarColisorEstatico(mundo, x, y, largura, altura) {

    return mundo.createCollider(
        RAPIER.ColliderDesc
            .cuboid(largura / 2, altura / 2)
            .setTranslation(x, y)
    );
}

// Elemento de texto do HUD (cria-o se ainda não existir)
export function criarHUD(id, conteudo) {

    let elemento = document.getElementById(id);

    if (!elemento) {
        elemento = document.createElement('div');
        elemento.id = id;
        document.body.appendChild(elemento);
    }

    elemento.textContent = conteudo;

    return elemento;
}

// Janela por cima do jogo (fim de nível, introdução...)
export function criarOverlay(id, corBorda, conteudo) {

    const overlay = document.createElement('div');

    overlay.id = id;
    overlay.className = 'ecran-jogo-overlay';

    overlay.style.cssText = `
        position:fixed;
        inset:0;
        z-index:20000;
        display:flex;
        align-items:center;
        justify-content:center;
        background:rgba(2,7,18,.94);
        padding:20px;
        box-sizing:border-box;
        overflow-y:auto;
    `;

    overlay.innerHTML = `
        <div
            class="painel-ecran-jogo"
            style="
                margin:auto;
                background:#091a2d;
                border:2px solid ${corBorda};
                color:white;
                max-width:520px;
                width:100%;
                padding:36px;
                text-align:center;
                border-radius:16px;
                font-family:Arial,sans-serif;
                box-sizing:border-box;
                line-height:1.6;
            "
        >
            ${conteudo}
        </div>
    `;

    document.body.appendChild(overlay);

    return overlay;
}
