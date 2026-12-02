import './style.css';
import { nivel2Desbloqueado } from './Scripts/Progresso.js';

// ========================================
// ESCOLHER O NÍVEL A CARREGAR
// ----------------------------------------
// ?nivel=2  -> Nível 2 (Reator)
// (nada)    -> Menu + Nível 1 (Laboratório)
// ========================================

const parametros = new URLSearchParams(
    window.location.search
);

if (parametros.get('nivel') === '2' && nivel2Desbloqueado()) {

    await import('./Scenes/Level2.js');

} else {

    // Nível 2 ainda bloqueado: voltar ao menu
    if (parametros.get('nivel') === '2') {
        window.history.replaceState(null, '', window.location.pathname);
    }

    await import('./Scenes/Level1.js');
}
