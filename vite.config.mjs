import { defineConfig } from 'vite';

// ========================================
// CONFIGURAÇÃO DO VITE
// ----------------------------------------
// base: './' faz com que a build (pasta dist)
// use caminhos relativos e funcione em qualquer
// servidor, mesmo dentro de uma subpasta
// (ex.: https://utilizador.github.io/EscapeLab/).
// ========================================

export default defineConfig({
    base: './',

    build: {
        // O Three.js e o Rapier são grandes; evitar o aviso de tamanho
        chunkSizeWarningLimit: 4000
    }
});
