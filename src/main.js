import './style.css';

// ========================================
// ESCOLHER O NÍVEL A CARREGAR
// ----------------------------------------
// ?nivel=2  -> Nível 2 (Reator)
// (nada)    -> Menu + Nível 1 (Laboratório)
// ========================================

const parametros = new URLSearchParams(
    window.location.search
);

if (parametros.get('nivel') === '2') {

    await import('./Scenes/Level2.js');

} else {

    await import('./Scenes/Level1.js');
}
