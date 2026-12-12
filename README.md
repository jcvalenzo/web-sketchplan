# SketchPlan

App web personal para dibujar planos a mano alzada, ponerles medidas y enderezarlos.
Solo frontend: React + TypeScript + Vite y dibujo en SVG. Los controles interactivos (diálogo,
interruptores, panel de herramientas, lista de unidades y tooltips) son de [Ark UI](https://ark-ui.com/)
(`@ark-ui/react`, sin estilos, licencia MIT) y los íconos de [Lucide](https://lucide.dev/) (`lucide-react`,
licencia ISC). Todo el aspecto sale de `theme.css` y `styles.css`. Para exportar se usan
[jsPDF](https://github.com/parallax/jsPDF) y [svg2pdf.js](https://github.com/yWorks/svg2pdf.js) (PDF) y
[@tarikjabiri/dxf](https://github.com/dxfjs/writer) (DXF), todas con licencia MIT y cargadas solo al exportar.

## Instalar

Requiere Node.js 22 o superior (Vite 8 no funciona con Node 18). Con nvm, `nvm use` toma la versión
de `.nvmrc` (24).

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
npm run format   # da formato a todo con Prettier (.prettierrc.json)
npm run format:check  # solo revisa el formato, sin cambiar archivos
```

## Cómo se usa

### Dibujar

Elige una herramienta en el panel de la derecha (abajo en pantallas angostas):

| Herramienta     | Atajo | Qué hace                                                                                                                                                 |
| --------------- | ----- | -------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Seleccionar     | `S`   | Toca un elemento para ver y editar sus propiedades. Arrastra una línea o un vértice para moverlo; arrastra sobre el vacío para elegir varios.            |
| Trazo libre     | `D`   | Arrastra para dibujar; el trazo se convierte en líneas rectas. Si terminas cerca de donde empezaste, la figura se cierra. Tocar una línea la selecciona. |
| Línea           | `L`   | Arrastra de un extremo al otro.                                                                                                                          |
| Rectángulo      | `R`   | Arrastra en diagonal: crea 4 líneas a escuadra, medibles como las demás.                                                                                 |
| Círculo         | `C`   | Arrastra desde el centro hacia afuera. El radio es medible.                                                                                              |
| Puerta          | `P`   | Toca una línea para colocarla (80 cm de ancho inicial). Si no hay línea bajo el dedo, no se coloca.                                                      |
| Ventana         | `V`   | Igual que la puerta (120 cm de ancho inicial).                                                                                                           |
| Texto           | `T`   | Toca donde quieras la etiqueta y escribe el texto en el panel de propiedades.                                                                            |
| Borrar elemento | `E`   | Toca un elemento para borrarlo.                                                                                                                          |

Los atajos no se activan mientras escribes en un campo. Con el teclado, `Tab` entra al panel de
herramientas y las flechas cambian de herramienta.

Otros atajos:

| Tecla                            | Qué hace                                            |
| -------------------------------- | --------------------------------------------------- |
| `A`                              | Activa o desactiva "Ajustar a cuadrícula".          |
| `Alt` (mantener)                 | Desactiva el ajuste mientras dibujas.               |
| `Espacio` (mantener) + arrastrar | Desplaza la vista (con el puntero sobre el lienzo). |
| Rueda                            | Zoom centrado en el puntero.                        |

### Ajustar a cuadrícula

- Interruptor **Ajustar a cuadrícula** en la barra superior (activo por defecto; se recuerda entre visitas),
  atajo `A`. Mantener `Alt` lo desactiva mientras dibujas.
- Se aplica a Línea, Rectángulo, Círculo (centro y borde), Puerta, Ventana y Texto. **No** al trazo libre.
- Los puntos van a la intersección más cercana del cuadro menor visible. Si hay un vértice existente a
  menos de 12 px, se usa ese vértice. La vista previa ya muestra el punto ajustado.
- Puertas y ventanas: si el punto ajustado queda lejos de toda línea, se coloca donde tocaste.
- Ajustarse a un vértice no une las líneas: se crea un punto nuevo en la misma posición.

### Seleccionar y mover

- Con **Seleccionar**, arrastra sobre un espacio vacío: se dibuja un rectángulo y quedan elegidos los
  vértices dentro y las líneas con **ambos** extremos dentro. Un toque sobre el vacío quita la selección.
- Arrastra una línea para moverla, o un vértice para mover solo ese punto (las líneas que llegan a él se estiran).
  Si lo que arrastras es parte de la selección múltiple, se mueve toda junta.
- Al mover se aplica el ajuste a la cuadrícula (o a otro vértice) sobre el vértice más cercano al puntero; `Alt` lo evita.
- Las medidas se respetan como al medir: si el movimiento estira la línea de referencia, la escala se recalcula;
  si deja medidas incompatibles, se marcan en rojo y el plano no cambia. Cada arrastre se deshace de una vez.
- Un movimiento de menos de 6 px es un toque, no un arrastre (zona muerta). Vale igual al dibujar: un toque
  con Línea, Rectángulo o Círculo no dibuja nada.
- La selección múltiple no incluye círculos ni textos.

### Trazos, vértices y marcas

- Los vértices se ven como círculos pequeños; su área de toque es más grande que el círculo.
  Con Seleccionar, Trazo libre o Borrar, tocar un vértice elige una de sus líneas.
- Cada línea tiene una marca pequeña en su punto medio: al tocarla se selecciona la línea y el cursor
  queda en el campo de medida (con Borrar, la borra).
- La línea seleccionada se ve en ámbar, **más gruesa** y con sus vértices agrandados y rellenos, para no
  depender solo del color.

### Etiquetas de medida

- Cada línea con medida muestra una etiqueta azul con el texto de la medida, al lado de la línea
  (corrida desde el punto medio para no tapar la marca) y siempre horizontal.
- Las líneas sin medida muestran el estimado con `≈`, en una etiqueta más tenue con borde punteado.
- Tocar una etiqueta (con Seleccionar, Trazo libre o Borrar) abre la edición de esa medida, igual que la marca.
- El radio de los círculos usa la misma etiqueta; tocarla selecciona el círculo.

### Zoom y desplazamiento

- **Zoom**: rueda del mouse o pellizco (dos dedos o trackpad), centrado en el puntero.
- **Desplazar**: arrastra con el botón central, mantén `Espacio` y arrastra, o arrastra con dos dedos.
- **Ajustar a pantalla**: botón de la esquina inferior derecha del lienzo; muestra todo el dibujo.
- Las líneas y textos mantienen su grosor y tamaño en pantalla con cualquier zoom.

### Cuadrícula

- Interruptor **Mostrar cuadrícula** en la barra superior (activo por defecto; se recuerda entre visitas).
- Con escala, la cuadrícula está en medidas reales: el cuadro menor sale de la serie 1-2-5
  (1 cm, 2 cm, 5 cm, 10 cm…) para verse de 8 a 40 px, y cada 5 o 10 cuadros hay una línea más marcada.
  El paso actual se muestra abajo a la izquierda, por ejemplo `cuadro: 10 cm`.
- Sin escala, el cuadro mide 100 unidades del lienzo (línea mayor cada 500) y el texto dice
  `cuadro: sin escala`. Con poco zoom se omiten las líneas que quedarían demasiado juntas.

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
- Las medidas que escribes se redondean al milímetro.

### Barra superior y línea de ayuda

- De izquierda a derecha: nombre del dibujo (por ahora siempre "Sin título"), Deshacer, Rehacer, Enderezar,
  Unidad, Limpiar todo, los interruptores **Mostrar cuadrícula** y **Ajustar a cuadrícula**, **Guardar
  proyecto**, **Abrir proyecto**, **Exportar** y **Guardar** (desactivado: "Próximamente", reservado para
  guardar en línea más adelante).
- En pantallas más angostas los botones muestran solo el ícono; el nombre sigue disponible al pasar el
  puntero y para lectores de pantalla.
- Bajo la barra, una línea de ayuda explica la herramienta activa. Los textos están en `TOOL_HELP`
  (`src/domain/tools.ts`).
- **Deshacer / Rehacer**: cubren dibujo, figuras, medidas, enderezado, borrado y "Limpiar todo".
- **Enderezar**: lleva a 0°, 45° o 90° las líneas que están a menos de 12° de esos ángulos y
  ajusta los largos medidos. Si las medidas se contradicen, se marcan en rojo y el plano no cambia.
- **Limpiar todo**: pide confirmación y vacía el plano (puntos, líneas, figuras, textos y escala).
  Se puede deshacer.

### Guardar y abrir proyectos

- **Copia automática**: el plano se guarda solo en este navegador (`localStorage`) un segundo después de cada
  cambio y al cerrar la página. Al volver a abrir la app pregunta **"¿Recuperar el plano guardado?"**:
  "Recuperar" lo carga; "Empezar de nuevo" descarta la copia. Si el navegador no tiene espacio (o no permite
  guardar), lo avisa una vez y sugiere descargar el proyecto. La copia es solo de este navegador.
- **Guardar proyecto** descarga `Sin título.json`, un sobre `{ "app": "sketchplan", "version": 3, "plan": … }`
  con el plano completo (medidas, escala, puertas, ventanas, círculos y textos).
- **Abrir proyecto** carga un `.json` guardado así. Se valida de forma estricta antes de tocar el plano
  (`src/domain/project.ts` y `planFormat.ts`, sin librerías): extensión y tipo, máximo 5 MB, JSON válido,
  estructura, tipos, coordenadas y medidas finitas y en rango, ids únicos y referencias existentes. Una versión
  mayor a la que entiende la app se rechaza con un mensaje; una anterior se migra. Si algo falla, el plano
  actual no cambia y el mensaje dice por qué. Abrir se puede deshacer. Nada del archivo se inserta como HTML.
- No hay imagen de fondo en la app, así que tampoco se guarda.

### Exportar

- **Exportar** (barra superior) abre un diálogo: elige el formato, sus opciones y el nombre del archivo, y
  pulsa "Exportar …". El archivo se descarga y el panel lo confirma. Con el plano vacío el botón está
  desactivado ("Plano vacío"). Si algo falla, el error se muestra en el diálogo y el plano no cambia.
- Opciones de todos los formatos: **título** (va en el PDF y en el SVG), **nombre del archivo**, **incluir
  medidas** (sí por defecto) e **incluir cuadrícula** cada 1 m (no por defecto).
- El nombre del archivo sigue al título hasta que lo editas. Se limpia: quedan letras (con tildes y ñ),
  números, espacios y `. _ -`; lo demás (barras, dos puntos, comodines) se quita. Vacío pasa a `plano`.
- Todos los formatos salen de la misma **escena de exportación** (`src/domain/export/scene.ts`), calculada
  desde el plano y no desde la pantalla, en milímetros reales (con la escala del plano; sin escala, 1 mm por
  unidad). Usan una paleta de impresión fija (`src/domain/export/palette.ts`): fondo blanco, líneas y textos
  negros y cuadrícula gris, sin importar el tema oscuro de la app. Los largos estimados llevan `~` en vez de `≈`.
- Qué incluye la escena: muros (líneas o arcos), círculos, puertas (hoja abierta a 90° y arco de apertura, con
  la bisagra en el inicio del vano y abriendo hacia la izquierda de la línea: el plano aún no guarda el
  sentido), ventanas (dos líneas paralelas al muro), textos, etiquetas de medida y, si se pide, la cuadrícula.

| Formato | Qué es                                                    | Opciones propias                                                    |
| ------- | --------------------------------------------------------- | ------------------------------------------------------------------- |
| PDF     | Hoja para imprimir, con pie (título, fecha y escala)      | Hoja A4 o A3; escala "Ajustar a la hoja" o 1:20, 1:50, 1:100, 1:200 |
| PNG     | Imagen con fondo blanco (1x = 1 px cada 10 mm)            | Resolución 1x, 2x o 4x (máximo 8192 px por lado)                    |
| SVG     | Dibujo vectorial; 1 unidad = 1 mm, con `viewBox`          | —                                                                   |
| DXF     | Para CAD (LibreCAD, AutoCAD…), versión AC1021 (UTF-8), mm | —                                                                   |

- **PDF**: la orientación es automática (apaisada si el dibujo es más ancho que alto). Las escalas fijas solo
  están si el plano tiene escala (mide una línea); si el dibujo no cabe, el mensaje sugiere otra escala o A3.
  Sin escala solo se puede ajustar a la hoja y el PDF lleva la nota "Sin escala definida: el dibujo no está a
  escala". Usa la fuente estándar Helvetica: tildes, ñ y ° se ven bien; otros símbolos pueden no verse.
- **PNG**: si a la resolución elegida un lado pasa de 8192 px, la imagen se reduce hasta caber y se avisa.
- **DXF**: unidades en mm declaradas en el encabezado (`$INSUNITS = 4`). El eje y se invierte respecto de la
  pantalla, con el mismo origen: un punto en y = 1000 de la pantalla sale en y = −1000, así el plano no sale
  espejado. Capas: `MUROS`, `PUERTAS`, `VENTANAS`, `MEDIDAS`, `TEXTOS`, `HABITACIONES` (y `CUADRICULA` si se
  pide), cada una con su color. Líneas como `LINE`, arcos como `ARC`, círculos como `CIRCLE` y textos y
  medidas como `TEXT` de 150 mm de alto (`src/domain/export/config.ts`); sin cotas `DIMENSION`.
- **No se exporta**: la imagen de fondo (la app aún no tiene) ni habitaciones (aún no existen; la capa
  `HABITACIONES` queda vacía). Las librerías de PDF y DXF se descargan la primera vez que exportas en ese
  formato, así que esa vez puede tardar un poco más.
- **Política de seguridad (CSP)**: si publicas la app con una CSP estricta, debe permitir `blob:` en
  `img-src` (el PNG dibuja el SVG desde una URL `blob:`) y para las descargas (enlaces a URLs `blob:`).

## Estructura

- `src/domain/tolerances.ts`: todas las tolerancias con nombre (zona muerta de arrastre, captura del ajuste,
  áreas de toque, ángulos de enderezado, redondeos, márgenes numéricos y límites del zoom). Ningún otro
  archivo repite esos números.
- `src/domain/project.ts`: archivo de proyecto (sobre, revisión de nombre, tipo y tamaño, lectura estricta) y
  constantes de la copia automática. En la UI, `storage.ts` la guarda y lee, y `useAutosave.ts` la programa.
- `src/domain/planFormat.ts`: formato guardado del plano. Cada versión tiene un número y una migración
  por cada salto (hoy la 1 pasa a la 3; la 2 no se publicó). Al cargar se migra y después se valida de forma
  estricta; una versión mayor a la soportada se rechaza. `src/domain/__fixtures__/` tiene planos de
  referencia (rectángulo de 4000 × 3000 mm, forma en L, rectángulo con puerta y ventana, y una copia del
  formato v3 que se conserva cuando cambie el formato); sus pruebas verifican área, perímetro y medidas.
- `src/domain/geometry/polygon.ts`: área y perímetro de un contorno cerrado (por ahora solo lo usan las pruebas).
- `src/domain/geometry/segment.ts`: toda la geometría de un segmento (largo, punto en una posición, punto
  medio, caja, distancia y prueba de toque). El resto del código la usa en vez de calcular por su cuenta.
- `src/domain/export/`: exportación pura (escena, SVG, tamaño del PNG, hoja y escala del PDF, entidades y
  ángulos del DXF, nombre de archivo, paleta de impresión y medidas fijas en `config.ts`).
  `src/ui/export/` solo dibuja el PNG en un canvas, carga jsPDF/svg2pdf.js y la librería DXF con `import()`
  dinámico y descarga el archivo; `ExportDialog.tsx` es el diálogo.
- `src/domain/`: lógica pura sin React ni DOM, con sus pruebas: modelo en mm, escala, unidades, figuras,
  puertas y ventanas, textos, simplificación, enderezado, historial, vista (zoom), cuadrícula, ajuste,
  etiquetas, selección y movimiento. `tools.ts` reúne todo lo que se sabe de cada herramienta (nombre, atajo,
  ayuda, si se ajusta y si elige elementos): agregar una herramienta empieza ahí.
- `src/ui/`: componentes React. La UI solo llama al dominio y muestra sus resultados.
  - `App.tsx` coordina el estado del editor (plano con historial, selección y mensajes).
  - `TopBar.tsx`, `PropertiesPanel.tsx`, `ToolPanel.tsx` y `ConfirmModal.tsx`: las partes de la pantalla.
  - `Canvas.tsx` dibuja el plano y traduce los gestos; `canvas/hooks.ts` lo conecta con el DOM
    (tamaño, rueda, Espacio) y `canvas/layers.tsx` tiene las piezas de dibujo sin estado.
  - `controls.tsx` reúne los controles sobre Ark UI (botón con tooltip, interruptor, lista desplegable).
  - `usePreferences.ts` y `storage.ts`: preferencias en `localStorage` (si faltan o no son válidas se usan
    los valores por defecto). `useShortcuts.ts`: atajos de teclado.
  - `theme.css` es el único archivo de tema (todos los colores, grosores y espaciados como variables CSS;
    hoy solo oscuro) y `styles.css` solo usa esas variables.

## Soporte de arcos

Qué partes del programa entienden segmentos curvos (arcos). Se actualiza en cada fase. Hoy todos los
segmentos son rectos: las funciones de geometría aceptan la curvatura, pero todavía no la usan.

| Función                                    | Arcos                                                                       |
| ------------------------------------------ | --------------------------------------------------------------------------- |
| Geometría de segmento (`segment.ts`)       | solo `arcOf` (centro, radio y ángulos del arco)                             |
| Largo, medidas y escala                    | no                                                                          |
| Etiquetas de medida y marca del medio      | no                                                                          |
| Puertas y ventanas (posición y colocación) | no                                                                          |
| Selección por toque en el lienzo           | no                                                                          |
| Selección por rectángulo                   | no                                                                          |
| Ajuste a cuadrícula                        | no                                                                          |
| Mover vértices                             | no                                                                          |
| Enderezar                                  | no                                                                          |
| Ajustar a pantalla (caja del dibujo)       | no                                                                          |
| Área y perímetro (solo en pruebas)         | no                                                                          |
| Habitaciones (detección)                   | no existe                                                                   |
| Exportación: escena, SVG, PNG y PDF        | sí: un segmento con flecha sale como arco                                   |
| Exportación DXF                            | sí: `ARC` con centro, radio y ángulos correctos para cada lado de la flecha |
| Materiales                                 | no existen                                                                  |

## Limitaciones conocidas

- Las etiquetas de medida se pueden superponer entre sí (líneas cortas o muy juntas): todavía no se reacomodan.
- El ancho de las etiquetas se estima por la cantidad de caracteres, así que puede quedar algo más ancho que el texto.
- Exportación: las etiquetas tampoco se reacomodan; los arcos se pueden exportar, pero el plano todavía no
  permite dibujarlos; las puertas abren siempre hacia el mismo lado de su línea.

## Lo que NO incluye

- Guardar en línea o sincronizar entre dispositivos (la copia automática es solo de este navegador).
- Ponerle nombre al dibujo.
- Exportar a otros formatos (DWG, etc.) o incluir una imagen de fondo.
- Backend, cuentas o sincronización.
- Medición por Bluetooth.
- Ángulos distintos de 0°, 45° y 90° al enderezar.
- Mover círculos, textos, puertas o ventanas a mano (las puertas y ventanas siguen a su línea).
- Unir un trazo nuevo con líneas existentes.
- Atajos para deshacer/rehacer (Ctrl+Z) o borrar con la tecla Supr.
