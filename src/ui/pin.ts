import Phaser from 'phaser';

/**
 * Fija un objeto y TODOS sus descendientes a la pantalla (scrollFactor 0).
 *
 * No basta con `container.setScrollFactor(0, 0, true)`: Phaser solo cambia los hijos que ya tienen la propiedad
 * como propia (`hasOwnProperty`), y la mayoría la heredan del prototipo, así que quedan con 1. Para el dibujo da
 * igual (manda el contenedor), pero la detección de toques usa el valor de cada hijo: con la cámara desplazada,
 * esos hijos dejan de recibir toques. Aquí se asigna en cada objeto y se recorre todo el árbol.
 */
export function pinToScreen<T extends Phaser.GameObjects.GameObject>(obj: T): T {
  const o = obj as unknown as { scrollFactorX?: number; scrollFactorY?: number };
  if (o.scrollFactorX !== undefined) {
    o.scrollFactorX = 0;
    o.scrollFactorY = 0;
  }
  if (obj instanceof Phaser.GameObjects.Container) for (const child of obj.list) pinToScreen(child);
  return obj;
}
