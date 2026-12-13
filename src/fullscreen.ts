/**
 * En celulares y tablets, el primer toque pone el juego en pantalla completa y bloquea la
 * orientación horizontal donde el navegador lo permite (Android). En iPhone no existe esa opción
 * para páginas: allí se gana espacio agregando el juego a la pantalla de inicio (ver README).
 */
export function setupFullscreen() {
  const touch = window.matchMedia('(pointer: coarse)');
  const root = document.documentElement;
  if (!root.requestFullscreen) return;

  const enter = () => {
    if (!touch.matches || document.fullscreenElement) return;
    root
      .requestFullscreen({ navigationUI: 'hide' })
      .then(() => {
        const o = screen.orientation as ScreenOrientation & { lock?: (o: string) => Promise<void> };
        return o.lock?.('landscape');
      })
      .catch(() => {
        // Si el navegador lo niega, el juego sigue igual en la ventana normal.
      });
  };
  // Se pide en cada toque mientras no esté en pantalla completa (por si la niña sale con "atrás").
  document.addEventListener('pointerup', enter);
}
