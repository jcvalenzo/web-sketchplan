# SketchPlan

App web personal para dibujar planos a mano alzada, ponerles medidas y enderezarlos.
Solo frontend: React + TypeScript + Vite, dibujo en SVG y estilos con
[Fomantic UI](https://fomantic-ui.com/) (`fomantic-ui-css`, licencia MIT).

## Instalar

Requiere Node.js 20 o superior.

```sh
npm install
```

## Correr

```sh
npm run dev      # abre http://localhost:3000
npm run build    # revisa tipos y genera dist/
```

## Probar

```sh
npm run test     # pruebas unitarias (Vitest) y la prueba de UI (Testing Library)
npm run lint     # ESLint en modo estricto
```

## Cómo se usa

### Dibujar

Elige una herramienta en el panel de la derecha (abajo en pantallas angostas):

| Herramienta | Atajo | Qué hace |
|---|---|---|
| Seleccionar | `S` | Toca un elemento para ver y editar sus propiedades. |
| Trazo libre | `D` | Arrastra para dibujar; el trazo se convierte en líneas rectas. Si terminas cerca de donde empezaste, la figura se cierra. Tocar una línea la selecciona. |
| Línea | `L` | Arrastra de un extremo al otro. |
| Rectángulo | `R` | Arrastra en diagonal: crea 4 líneas a escuadra, medibles como las demás. |
| Círculo | `C` | Arrastra desde el centro hacia afuera. El radio es medible. |
| Puerta | `P` | Toca una línea para colocarla (80 cm de ancho inicial). Si no hay línea bajo el dedo, no se coloca. |
| Ventana | `V` | Igual que la puerta (120 cm de ancho inicial). |
| Texto | `T` | Toca donde quieras la etiqueta y escribe el texto en el panel de propiedades. |
| Borrar elemento | `E` | Toca un elemento para borrarlo. |

Los atajos no se activan mientras escribes en un campo.

### Zoom y desplazamiento

- **Zoom**: rueda del mouse o pellizco (dos dedos o trackpad), centrado en el puntero.
- **Desplazar**: arrastra con el botón central, mantén `Espacio` y arrastra, o arrastra con dos dedos.
- **Ajustar a pantalla**: botón de la esquina inferior derecha del lienzo; muestra todo el dibujo.
- Las líneas y textos mantienen su grosor y tamaño en pantalla con cualquier zoom.

### Medidas y escala

- Selecciona una línea y escribe su medida (m o cm). La primera medida fija la **escala**
  del plano (milímetros por unidad del lienzo).
- Con escala, las líneas sin medida muestran su largo estimado en gris, por ejemplo `≈ 2,35 m`.
- Cambiar la medida de la línea de referencia recalcula la escala, salvo que choque con
  otras medidas: en ese caso se marcan en rojo y el plano no cambia.
- El radio de un círculo tiene su propia medida y su estimado `≈`, pero no cambia la escala.
- Las puertas y ventanas siguen a su línea cuando se mueve y no pueden ser más anchas que ella.
  Sin escala se usa 1 mm por unidad.
- Formato automático: menos de 1 m se muestra en cm, desde 1 m en m (2 decimales como máximo).
  El selector "Unidad" de la barra superior fuerza cm o m en todo el plano. Todo se guarda en mm.

### Barra superior

- **Deshacer / Rehacer**: cubren dibujo, figuras, medidas, enderezado, borrado y "Limpiar todo".
- **Enderezar**: lleva a 0°, 45° o 90° las líneas que están a menos de 12° de esos ángulos y
  ajusta los largos medidos. Si las medidas se contradicen, se marcan en rojo y el plano no cambia.
- **Limpiar todo**: pide confirmación y vacía el plano (puntos, líneas, figuras, textos y escala).
  Se puede deshacer.

## Estructura

- `src/domain/`: lógica pura sin React ni DOM (modelo en mm, escala, unidades, figuras,
  puertas y ventanas, textos, simplificación, enderezado, historial) y sus pruebas.
- `src/ui/`: componentes React, lienzo SVG y `styles.css`, el único archivo de tema
  (colores y espaciados como variables CSS).

## Lo que NO incluye

- Guardar o abrir planos (se pierden al recargar la página).
- Exportar (PDF, imagen, etc.).
- Backend, cuentas o sincronización.
- Medición por Bluetooth.
- Ángulos distintos de 0°, 45° y 90° al enderezar.
- Mover elementos o puntos a mano, y unir un trazo nuevo con líneas existentes.
- Atajos para deshacer/rehacer (Ctrl+Z) o borrar con la tecla Supr.
