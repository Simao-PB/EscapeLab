import { criarLaser } from '../Prefabs/Laser.js';

// ========================================
// SISTEMA DE LASERS
// Os lasers ligam e desligam em ciclo e tiram
// uma vida se o jogador lhes tocar ligados.
// ========================================

export default class SistemaLasers {

    // lista: [[x, y, altura, atraso], ...]
    // ciclo: duração de um ciclo (segundos)
    // ligado: quanto tempo do ciclo o laser está ligado
    constructor(cena, lista, ciclo, ligado) {

        this.lasers = lista.map(
            ([x, y, altura, atraso = 0]) => criarLaser(cena, x, y, altura, atraso)
        );

        this.ciclo = ciclo;
        this.ligado = ligado;
    }

    atualizar(tempo, posicaoJogador, gameManager) {

        for (const laser of this.lasers) {

            const ligado = (tempo + laser.atraso) % this.ciclo < this.ligado;

            laser.objeto.visible = ligado;

            if (!ligado) {
                continue;
            }

            const pertoX = Math.abs(posicaoJogador.x - laser.x) < 0.55;

            const pertoY =
                Math.abs(posicaoJogador.y - laser.y) < 0.55 + laser.altura / 2;

            if (pertoX && pertoY) {
                gameManager.receberDano();
            }
        }
    }
}
