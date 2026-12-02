import * as THREE from 'three';

import {
    carregarTextura,
    criarRetangulo,
    criarColisorEstatico
} from './Utilitarios.js';

// ========================================
// CENÁRIO
// Fundo do laboratório, chão (com ou sem poços
// de ácido) e paredes nas pontas do nível.
// ========================================

// Imagem de fundo repetida ao longo do nível
// tinta: cor que multiplica a imagem (0xffffff = original)
export function criarFundo(cena, inicio, fim, tinta = 0xffffff) {

    const material = new THREE.MeshBasicMaterial({
        map: carregarTextura('/assets/images/background_lab.jpg'),
        color: tinta,
        depthWrite: false
    });

    const altura = 12;
    const largura = altura * (2048 / 1143);

    for (let x = inicio; x < fim; x += largura) {

        const fundo = new THREE.Mesh(
            new THREE.PlaneGeometry(largura + 0.02, altura),
            material
        );

        fundo.position.set(x + largura / 2, -0.7, -5);

        cena.add(fundo);
    }
}

// Chão feito de troços [início, fim].
// Os espaços entre troços ficam com ácido (poços).
// Devolve uma função para animar o ácido.
export function criarChao(cena, mundo, opcoes) {

    const { segmentos, yChao, cor, corLinha } = opcoes;

    for (const [inicio, fim] of segmentos) {

        const largura = fim - inicio;
        const centro = (inicio + fim) / 2;

        criarRetangulo(cena, centro, -4.3, largura, 1, cor, 0.05);
        criarRetangulo(cena, centro, yChao, largura, 0.07, corLinha, 0.1);

        criarColisorEstatico(mundo, centro, -4.3, largura, 1);
    }

    // Ácido nos espaços entre os troços
    const materiaisAcido = [];

    for (let i = 0; i < segmentos.length - 1; i++) {

        const inicio = segmentos[i][1];
        const fim = segmentos[i + 1][0];

        const largura = fim - inicio;
        const centro = (inicio + fim) / 2;

        const acido = criarRetangulo(
            cena, centro, -4.6, largura, 1.4, 0x1c8f35, 0.05, 0.8
        );

        const superficie = criarRetangulo(
            cena, centro, -3.95, largura, 0.1, 0x8dff7a, 0.06, 0.9
        );

        materiaisAcido.push(acido.material, superficie.material);
    }

    // Ácido a "borbulhar"
    return function atualizarAcido(tempo) {

        for (const material of materiaisAcido) {
            material.opacity = 0.7 + Math.sin(tempo * 4) * 0.15;
        }
    };
}

// Paredes invisíveis nas pontas do nível
export function criarParedes(mundo, inicio, fim) {

    criarColisorEstatico(mundo, inicio - 0.15, 0, 0.3, 12);
    criarColisorEstatico(mundo, fim + 0.15, 0, 0.3, 12);
}
