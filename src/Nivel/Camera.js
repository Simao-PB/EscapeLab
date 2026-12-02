import * as THREE from 'three';

// ========================================
// CÂMARA QUE SEGUE O JOGADOR
// Só se move na horizontal e nunca mostra
// para fora dos limites [inicio, fim].
// ========================================

export function seguirJogador(camera, xJogador, inicio, fim, delta) {

    const metadeVista = (camera.right - camera.left) / 2;

    const minimo = inicio + metadeVista;
    const maximo = fim - metadeVista;

    const alvoX = THREE.MathUtils.clamp(
        xJogador,
        Math.min(minimo, maximo),
        Math.max(minimo, maximo)
    );

    // Movimento suave até ao alvo
    camera.position.x = THREE.MathUtils.lerp(
        camera.position.x,
        alvoX,
        Math.min(1, delta * 5)
    );
}
