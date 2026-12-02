// ========================================
// PROGRESSO DO JOGADOR
// ----------------------------------------
// Guarda no browser (localStorage) se o Nível 1
// já foi concluído, para desbloquear o Nível 2.
// ========================================

const CHAVE_NIVEL1 = 'escapeLab_nivel1Concluido';

export function nivel2Desbloqueado() {

    try {
        return localStorage.getItem(CHAVE_NIVEL1) === 'sim';
    } catch {
        // Browser sem acesso ao localStorage (ex.: modo privado)
        return false;
    }
}

export function desbloquearNivel2() {

    try {
        localStorage.setItem(CHAVE_NIVEL1, 'sim');
    } catch {
        // Sem localStorage o desbloqueio não fica guardado
    }
}
