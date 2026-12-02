import * as THREE from 'three';

// ========================================
// ENERGIA (objeto para recolher)
// Círculo amarelo que flutua e roda.
// ========================================

export default class Energia {

    constructor(cena, x, y) {

        this.cena = cena;
        this.x = x;
        this.y = y;
        this.recolhida = false;

        this.grupo = new THREE.Group();

        const brilho = new THREE.Mesh(
            new THREE.RingGeometry(0.25, 0.32, 32),
            new THREE.MeshBasicMaterial({
                color: 0xfff3a0,
                transparent: true,
                opacity: 0.65,
                side: THREE.DoubleSide
            })
        );

        const nucleo = new THREE.Mesh(
            new THREE.CircleGeometry(0.22, 32),
            new THREE.MeshBasicMaterial({ color: 0xffd447 })
        );

        nucleo.position.z = 0.01;

        this.grupo.add(brilho, nucleo);
        this.grupo.position.set(x, y, 0.5);

        cena.add(this.grupo);
    }

    // Anima a energia e devolve true se o jogador a apanhou agora
    atualizar(tempo, posicaoJogador) {

        if (this.recolhida) {
            return false;
        }

        this.grupo.position.y = this.y + Math.sin(tempo * 3 + this.x) * 0.12;
        this.grupo.rotation.z += 0.01;

        const pertoX = Math.abs(posicaoJogador.x - this.x) < 0.65;
        const pertoY = Math.abs(posicaoJogador.y - this.grupo.position.y) < 0.75;

        if (!pertoX || !pertoY) {
            return false;
        }

        this.recolher();

        return true;
    }

    recolher() {

        this.recolhida = true;

        this.cena.remove(this.grupo);

        this.grupo.traverse(objeto => {

            if (objeto.isMesh) {
                objeto.geometry.dispose();
                objeto.material.dispose();
            }
        });
    }
}
