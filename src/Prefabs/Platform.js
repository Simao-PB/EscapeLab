import * as THREE from 'three';

import { carregarTextura, criarColisorEstatico } from '../Nivel/Utilitarios.js';

// ========================================
// PLATAFORMA ESTÁTICA
// Imagem platform_lab.png + colisor de física.
// ========================================

// Material partilhado pelas plataformas (estáticas e móveis)
export function criarMaterialPlataforma() {

    return new THREE.MeshBasicMaterial({
        map: carregarTextura('/assets/images/platform_lab.png'),
        transparent: true,
        depthWrite: false,
        side: THREE.DoubleSide
    });
}

export function criarPlataforma(cena, mundo, material, x, y, largura) {

    const alturaCollider = 0.35;
    const alturaVisual = largura * 0.30;

    // A imagem tem espaço vazio por cima: subir um pouco
    const ajusteVertical = 0.35;

    const objeto = new THREE.Mesh(
        new THREE.PlaneGeometry(largura, alturaVisual),
        material
    );

    objeto.position.set(
        x,
        y + alturaCollider / 2 - alturaVisual / 2 + ajusteVertical,
        0.3
    );

    cena.add(objeto);

    criarColisorEstatico(mundo, x, y, largura, alturaCollider);
}
