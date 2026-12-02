// ========================================
// PROGRESSO DO JOGADOR
// ----------------------------------------
// O Nível 2 começa sempre bloqueado quando
// se abre o jogo e só desbloqueia depois de
// concluir o Nível 1.
//
// Usa sessionStorage: o desbloqueio só dura
// enquanto o separador do jogo está aberto.
// Também é apagado ao recarregar a página (F5),
// para o jogo começar sempre do zero.
// ========================================

const CHAVE_NIVEL1 = 'escapeLab_nivel1Concluido';

// Recarregar a página (F5) conta como abrir o jogo de novo
function paginaFoiRecarregada() {

    const navegacao = performance.getEntriesByType('navigation')[0];

    return navegacao?.type === 'reload';
}

try {

    if (paginaFoiRecarregada()) {
        sessionStorage.removeItem(CHAVE_NIVEL1);
    }

    // Limpar o valor antigo, que ficava guardado para sempre
    localStorage.removeItem(CHAVE_NIVEL1);

} catch {
    // Browser sem acesso ao armazenamento: o Nível 2 fica bloqueado
}

export function nivel2Desbloqueado() {

    try {
        return sessionStorage.getItem(CHAVE_NIVEL1) === 'sim';
    } catch {
        return false;
    }
}

export function desbloquearNivel2() {

    try {
        sessionStorage.setItem(CHAVE_NIVEL1, 'sim');
    } catch {
        // Sem armazenamento o desbloqueio não fica guardado
    }
}
