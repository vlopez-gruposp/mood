/* MOOD — fotos reales de la sección Historia (archivos en web/assets/history/).
   Si un campo queda vacío, se usa la composición conceptual.
   - founders.group: foto grupal de los fundadores; story.js recorta a cada uno (de izquierda a
     derecha: Vasco Romero, Matthias Stimman, José Franco) y le quita el fondo con una máscara.
   - reels: una imagen por unidad del holding (se recorta para llenar la pantalla del teléfono). */
window.MOOD_PHOTOS = {
  founders: {
    group: 'fundadores.webp', cut: 'fundadores-cut.png',
    // recortes individuales de cuerpo entero (PNG transparente, ~870 × 1790). Si falta alguno,
    // ese fundador vuelve al recorte de la foto grupal.
    solo: { franco: 'franco.png', stimman: 'sttiman.png', romero: 'vasco.png' },
  },
  reels: {
    mood: 'reel-mood.png',
    sp: 'reel-grupo-sp.png',
    nova: 'supernova.jpg', // foto completa: se muestra entera (sin recortar la palabra SUPERNOVA)
    inf: 'reel-infinity.webp',
  },
};
