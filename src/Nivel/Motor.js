import * as THREE from 'three';
import RAPIER from '@dimforge/rapier2d-compat';

// ========================================
// MOTOR DO JOGO
// ----------------------------------------
// Cria o mundo de física (Rapier), a cena,
// a câmara e o renderer (Three.js).
// ========================================

// A física corre sempre a 60 passos por segundo
export const PASSO_FISICA = 1 / 60;

export async function criarMotor(corFundo) {

    await RAPIER.init();

    const mundo = new RAPIER.World({ x: 0, y: -19 });
    mundo.timestep = PASSO_FISICA;

    const cena = new THREE.Scene();
    cena.background = new THREE.Color(corFundo);

    const camera = new THREE.OrthographicCamera(-9, 9, 5, -5, 0.1, 100);
    camera.position.set(0, 0, 10);

    const renderer = new THREE.WebGLRenderer({ antialias: true });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));

    const elementoJogo = document.getElementById('game');

    if (!elementoJogo) {
        throw new Error('Falta o elemento #game no index.html');
    }

    elementoJogo.appendChild(renderer.domElement);

    // Ajustar a câmara ao tamanho da janela
    function redimensionar() {

        const proporcao = window.innerWidth / window.innerHeight;

        // Mostrar sempre pelo menos 18 unidades de largura
        const larguraVisivel = Math.max(18, 10 * proporcao);
        const alturaVisivel = larguraVisivel / proporcao;

        camera.left = -larguraVisivel / 2;
        camera.right = larguraVisivel / 2;
        camera.top = alturaVisivel / 2;
        camera.bottom = -alturaVisivel / 2;

        camera.updateProjectionMatrix();

        renderer.setSize(window.innerWidth, window.innerHeight);
    }

    window.addEventListener('resize', redimensionar);
    redimensionar();

    return { mundo, cena, camera, renderer };
}
