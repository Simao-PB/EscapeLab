import som from '../Scripts/AudioManager.js';

// ========================================
// ECRÃ FINAL DO JOGO
// ----------------------------------------
// Aparece depois de concluir o Nível 2.
// ========================================

export function mostrarEcraFinal(resumo) {

    if (document.getElementById('ecra-final-overlay')) {
        return;
    }

    const overlay = document.createElement('div');

    overlay.id = 'ecra-final-overlay';
    overlay.className = 'ecran-jogo-overlay';

    overlay.innerHTML = `
        <div class="painel-ecra-final">

            <div class="ecra-final-etiqueta">MISSÃO CUMPRIDA</div>

            <h1>CONSEGUISTE FUGIR DO LABORATÓRIO!</h1>

            <p class="ecra-final-texto">
                O robô atravessou o laboratório e o reator,
                derrotou o ${resumo.bossNivel1} e a ${resumo.bossNivel2}
                e chegou finalmente ao exterior.
            </p>

            <div class="ecra-final-resumo">
                <div>
                    <strong>Nível 1</strong>
                    <span>Laboratório</span>
                    <span>💀 ${resumo.bossNivel1}</span>
                </div>

                <div>
                    <strong>Nível 2</strong>
                    <span>Reator</span>
                    <span>🛸 ${resumo.bossNivel2}</span>
                </div>
            </div>

            <p class="ecra-final-obrigado">Obrigado por jogares Escape Lab!</p>

            <button id="final-jogar-novamente" class="botao-ecran-jogo">
                ↻ JOGAR NOVAMENTE
            </button>

            <button
                id="final-voltar-menu"
                class="botao-ecran-jogo botao-secundario"
            >
                ← VOLTAR AO MENU
            </button>
        </div>
    `;

    document.body.appendChild(overlay);

    // Música alegre depois do som de vitória
    setTimeout(() => som.tocarMusica('vitoria'), 1200);

    // Recomeçar desde o Nível 1
    document.getElementById('final-jogar-novamente')
        .addEventListener('click', () => {

            window.location.assign(
                window.location.pathname + '?reiniciar=1'
            );
        });

    document.getElementById('final-voltar-menu')
        .addEventListener('click', () => {

            window.location.assign(
                window.location.pathname
            );
        });
}
