// ========================================
// ECRÃ DE GAME OVER
// ----------------------------------------
// Chamado pelo GameManager quando o jogador
// fica sem vidas.
// ========================================

export function mostrarGameOver() {

    if (document.getElementById('game-over-overlay')) {
        return;
    }

    const overlay = document.createElement('div');

    overlay.id = 'game-over-overlay';
    overlay.className = 'ecran-jogo-overlay';

    // Estilo independente do CSS antigo
    Object.assign(overlay.style, {
        position: 'fixed',
        inset: '0',
        zIndex: '20000',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        background: 'rgba(2, 7, 18, 0.94)',
        padding: '20px',
        boxSizing: 'border-box'
    });

    overlay.innerHTML = `
        <div
            id="game-over-painel"
            class="painel-ecran-jogo"
            style="
                max-width: 520px;
                width: 100%;
                box-sizing: border-box;
                background: #091a2d;
                border: 2px solid #ff405d;
                border-radius: 16px;
                padding: 40px 30px;
                text-align: center;
                color: white;
                font-family: Arial, sans-serif;
            "
        >

            <div class="ecran-etiqueta">
                MISSÃO FALHADA
            </div>

            <h1 style="
                color: #ff405d;
                font-size: 46px;
                margin: 18px 0;
            ">
                GAME OVER
            </h1>

            <p style="
                color: #c8d5e8;
                font-size: 17px;
                line-height: 1.6;
                margin-bottom: 30px;
            ">
                O robô ficou sem energia!
                Tenta novamente escapar do laboratório.
            </p>

            <button
                id="botao-recomecar"
                class="botao-ecran-jogo"
                style="margin-bottom: 15px;"
            >
                RECOMEÇAR
            </button>

            <button
                id="botao-voltar-menu-gameover"
                class="botao-ecran-jogo botao-secundario"
            >
                ← VOLTAR AO MENU
            </button>

        </div>
    `;

    document.body.appendChild(overlay);

    // Recomeçar o nível atual
    document.getElementById('botao-recomecar')
        .addEventListener('click', () => {

            // Manter o nível atual (?nivel=2) ao recomeçar
            const parametros = new URLSearchParams(
                window.location.search
            );

            parametros.set('reiniciar', '1');

            window.location.assign(
                window.location.pathname + '?' + parametros
            );
        });

    // Regressar ao menu principal
    document.getElementById(
        'botao-voltar-menu-gameover'
    ).addEventListener('click', () => {

        window.location.assign(
            window.location.pathname
        );
    });
}
