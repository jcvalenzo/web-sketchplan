# SketchPlan

App web personal para dibujar planos a mano alzada, ponerles medidas y enderezarlos.
Solo frontend: React + TypeScript + Vite y dibujo en SVG. Los controles interactivos (diálogo,
interruptores, panel de herramientas, lista de unidades y tooltips) son de [Ark UI](https://ark-ui.com/)
(`@ark-ui/react`, sin estilos, licencia MIT) y los íconos de [Lucide](https://lucide.dev/) (`lucide-react`,
licencia ISC). Todo el aspecto sale de `theme.css` y `styles.css`. Para exportar se usan
[jsPDF](https://github.com/parallax/jsPDF) y [svg2pdf.js](https://github.com/yWorks/svg2pdf.js) (PDF) y
[@tarikjabiri/dxf](https://github.com/dxfjs/writer) (DXF), todas con licencia MIT y cargadas solo al exportar.
La vista 3D usa [three.js](https://threejs.org/) (licencia MIT; tipos de `@types/three`, MIT, solo para
compilar), cargado con `import()` solo al entrar al modo 3D. La app instalable y sin conexión usa [vite-plugin-pwa](https://vite-pwa-org.netlify.app/) (licencia MIT, solo al
compilar), que genera el service worker con Workbox (MIT); en el navegador solo se carga `workbox-window`, en un
archivo aparte.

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

## Instalar en la tablet y usar sin conexión

- La versión publicada (`npm run build`, o `npm run preview` para probarla en local) se puede **instalar**
  desde el navegador: en Chrome/Edge, "Instalar app"; en Safari de iPad, Compartir → "Agregar a inicio". Se
  abre como una app aparte (modo `standalone`), en horizontal o vertical. El manifiesto está en
  `src/pwaManifest.ts` y los íconos en `public/icons/`.
- Tras la primera visita, el service worker guarda todos los archivos de la app (también los de exportar), así
  que **se abre y se trabaja sin internet**: dibujar, medir, la copia automática (en el navegador), Guardar y
  Abrir proyecto y exportar funcionan igual, porque ninguno usa la red.
- Cuando se publica una versión nueva, aparece "Hay una versión nueva de la app" con **Recargar** y **Más
  tarde**; la app no cambia sola en medio de un trabajo.
- El service worker solo se registra en producción: `npm run dev` no lo usa.
- **Nota para cuando haya backend**: hoy el service worker solo precachea los archivos de la app y no tiene
  ninguna regla de caché en tiempo de ejecución, así que nunca guarda respuestas de red. Al agregar una API,
  no agregues `runtimeCaching` para ella en `vite.config.js` sin pensarlo (datos viejos o de otro usuario
  quedarían guardados), y deja sus rutas fuera de `navigateFallback` (ya está excluido `/api/` con
  `navigateFallbackDenylist`; si la API usa otra ruta, agrégala ahí).

## Probar

```sh
npm run test     # pruebas unitarias (Vitest) y la prueba de UI (Testing Library)
npm run lint     # ESLint en modo estricto
npm run format   # da formato a todo con Prettier (.prettierrc.json)
npm run format:check  # solo revisa el formato, sin cambiar archivos
```

## Cómo se usa

### Modos de trabajo

Arriba al centro se elige el modo. El activo queda resaltado y con una barra inferior, y se recuerda al
recargar la página.

| Modo    | Atajo | Qué hace                                                       |
| ------- | ----- | -------------------------------------------------------------- |
| Dibujar | `1`   | Dibujar y editar el plano (todo lo que se describe más abajo). |
| Medir   | `2`   | Recorrer los muros e ingresar sus medidas uno por uno.         |
| 3D      | `3`   | Ver los muros del plano en 3D, solo para mirar.                |

### Medir

Para tomar medidas en obra sin deformar el plano por error: en este modo el plano **no se puede mover, dibujar
ni borrar** (no hay panel de herramientas, y Enderezar y Limpiar todo quedan desactivados). Solo se elige un
muro, se mide y se mira; Deshacer sigue funcionando.

- Al entrar se resalta el primer muro sin medida (ámbar, más grueso y con la etiqueta destacada; "?" si
  todavía no hay escala para estimar su largo).
- Panel grande: campo numérico, unidad m/cm y los botones **Anterior**, **Saltar** y **Guardar y siguiente**.
  `Enter` guarda y avanza. Arriba, el progreso ("5 de 8 medidas"). Tocar otro muro lo elige.
- Guardar usa las mismas reglas que el panel de propiedades: una medida no válida o que contradice otras no se
  guarda, los muros en conflicto se marcan en rojo y no se avanza.
- Orden del recorrido (`walkOrder` en `src/domain/measureWalk.ts`): grupos de muros conectados por vértices
  compartidos, en orden de creación. Un contorno cerrado (una habitación) se recorre en sentido horario
  desde su muro más antiguo; los demás grupos, en cadena desde un extremo libre. "Saltar" va al siguiente sin
  medida (volviendo al principio); "Anterior" va al muro anterior del recorrido, medido o no.
- Al terminar aparece "Todas las medidas ingresadas", con botones para volver a Dibujar o exportar.

### 3D

Muestra los muros del plano extruidos, para visualizar (no se edita en 3D; tampoco hay panel de herramientas).

- **Girar**: arrastrar. **Acercar**: rueda o pellizco. **Desplazar**: botón derecho o dos dedos.
- Panel **Vista 3D**: espesor (10–1000 mm, por defecto 100) y altura (500–10 000 mm, por defecto 2400) de los
  muros, validados al aplicar. Se recuerdan en el navegador; no viajan en el archivo de proyecto.
- Cada tramo recto es una caja de largo L + espesor (se extiende la mitad del espesor en cada extremo, centrada en
  la línea), así las esquinas a 90° quedan cerradas. Puertas: vano hasta 2,10 m con dintel encima. Ventanas: vano
  entre 0,90 y 2,10 m. Los segmentos curvos (cuando existan) se aproximan con 16 tramos rectos. Sin escala se toma
  1 mm por unidad del lienzo. Todo está en `src/domain/walls3d.ts`, con sus constantes.
- Usa los colores del tema. Al salir del modo se liberan geometrías, materiales, el renderizador y el contexto
  WebGL. Sin WebGL, se avisa en vez de fallar.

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

### Lápiz y pantallas táctiles

- El lienzo distingue mouse, lápiz y dedo (Pointer Events). La decisión está en `decidePointer`
  (`src/domain/pointerPolicy.ts`).
- **Rechazo de palma**: mientras el lápiz está apoyado, y hasta 500 ms después de levantarlo
  (`PALM_REJECTION_MS`), los toques con el dedo se ignoran. Si la palma se apoyó antes que el lápiz, lo que
  empezó se cancela al apoyar el lápiz.
- **Solo lápiz para dibujar** (interruptor de la barra superior): el dedo no dibuja ni elige; con un dedo
  desplaza la vista y con dos hace zoom. Se activa solo la primera vez que se detecta un lápiz (con un aviso) y
  se puede desactivar; la elección se recuerda en el navegador.
- Sin lápiz apoyado, dos dedos siempre pellizcan para hacer zoom y desplazan la vista.
- La pulsación larga no abre el menú contextual sobre el lienzo.
- Todos los botones, interruptores y opciones de menú miden al menos 44 px. En tablets horizontales de menos de
  ~1360 px la barra superior ocupa dos filas en vez de taparse.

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
- **Medidas bloqueadas**: toda medida nueva queda bloqueada, y una edición que cambiaría su largo (mover,
  Enderezar, Hacer horizontal o vertical) se rechaza con los muros en conflicto marcados en rojo.
  Con **Desbloquear medida** deja de frenar las ediciones; si una edición cambia el largo de ese muro, la
  medida se quita y vuelve a mostrarse el estimado `≈` (la escala no cambia, aunque saliera de ese muro).

### Acciones rápidas del segmento

En modo Dibujar, al seleccionar un segmento aparece sobre el panel de propiedades una barra con botones
táctiles. Cada acción es una sola entrada de deshacer.

| Acción                        | Atajo                | Qué hace                                                                                                                                                 |
| ----------------------------- | -------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Hacer horizontal / vertical   | `Shift+H`, `Shift+V` | Gira el segmento alrededor de su vértice inicial, conservando su largo. Si cambiaría una medida bloqueada de un segmento unido, no se aplica y se marca. |
| Dividir                       | `Shift+D`            | Corta el segmento en su punto medio. Si tiene medida, pide confirmación y la quita. Puertas y ventanas pasan a la mitad donde está su centro.            |
| Curvar                        | —                    | Todavía no existe: aparece desactivado ("próximamente").                                                                                                 |
| Bloquear / Desbloquear medida | `Shift+B`            | Ver "Medidas bloqueadas" arriba. Desactivado si el segmento no tiene medida.                                                                             |
| Eliminar                      | `Supr` o `Retroceso` | Borra el segmento (y sus puertas y ventanas).                                                                                                            |

### Barra superior y línea de ayuda

- De izquierda a derecha: nombre del dibujo (por ahora siempre "Sin título"), selector de modo, Deshacer, Rehacer, Enderezar,
  Unidad, Limpiar todo, los interruptores **Mostrar cuadrícula**, **Ajustar a cuadrícula** y **Solo lápiz
  para dibujar**, **Modo claro / Modo oscuro**, **Guardar
  proyecto**, **Abrir proyecto**, **Exportar** y **Guardar** (desactivado: "Próximamente", reservado para
  guardar en línea más adelante).
- **Modo claro / oscuro**: el botón cambia el tema de toda la app (también la vista 3D). La primera vez se
  usa el del sistema; lo que elijas se recuerda en el navegador. Los colores de cada tema están en `theme.css`
  (`:root` y `:root[data-theme='light']`); las exportaciones siempre son en blanco y negro para imprimir.
- La barra nunca se superpone: si algo no cabe, pasa a una segunda fila. Los textos de los botones solo se
  muestran en pantallas de más de 2600 px; el nombre sigue disponible al pasar el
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
  por cada salto (la 1 pasa a la 3, porque la 2 no se publicó; la 3 pasa a la 4, que agrega las medidas
  desbloqueadas). Al cargar se migra y después se valida de forma estricta; una versión mayor a la soportada se
  rechaza. `src/domain/__fixtures__/` tiene planos de referencia en la versión actual (rectángulo de
  4000 × 3000 mm, forma en L, rectángulo con puerta y ventana, y `plan-v3.json`, que pese a su nombre es el plano
  "versión actual" de la prueba de carga sin cambios) y `plan-v3-original.json`, la copia que se conserva del
  formato v3 para probar su migración; sus pruebas verifican área, perímetro y medidas.
- `src/domain/geometry/polygon.ts`: área y perímetro de un contorno cerrado (por ahora solo lo usan las pruebas).
- `src/domain/geometry/segment.ts`: toda la geometría de un segmento (largo, punto en una posición, punto
  medio, caja, distancia y prueba de toque). El resto del código la usa en vez de calcular por su cuenta.
- `src/domain/export/`: exportación pura (escena, SVG, tamaño del PNG, hoja y escala del PDF, entidades y
  ángulos del DXF, nombre de archivo, paleta de impresión y medidas fijas en `config.ts`).
  `src/ui/export/` solo dibuja el PNG en un canvas, carga jsPDF/svg2pdf.js y la librería DXF con `import()`
  dinámico y descarga el archivo; `ExportDialog.tsx` es el diálogo.
- `src/domain/`: lógica pura sin React ni DOM, con sus pruebas: modelo en mm, escala, unidades, figuras,
  puertas y ventanas, textos, simplificación, enderezado, historial, vista (zoom), cuadrícula, ajuste,
  etiquetas, selección y movimiento. `modes.ts` define los modos de trabajo y sus atajos; `measureWalk.ts`, el recorrido del modo Medir y qué permite cada modo; `segmentActions.ts`, las acciones rápidas del segmento; `pointerPolicy.ts`, la decisión de lápiz, dedo y mouse; `walls3d.ts`, la geometría de la vista 3D (`src/ui/View3D.tsx` la dibuja con three.js). `tools.ts` reúne todo lo que se sabe de cada herramienta (nombre, atajo,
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
- Medir: solo un contorno cerrado simple cuenta como habitación; si a un contorno se le une otro muro, ese grupo se
  recorre en cadena. En Medir no se desplaza la vista con un dedo (sí con dos dedos, Espacio o la rueda).
- 3D: en uniones que no son a 90° puede haber pequeños solapes o huecos en las esquinas; puertas y ventanas
  superpuestas en un mismo muro no se fusionan; el espesor y la altura son iguales para todos los muros; la
  cámara no se maneja con el teclado.
- Acciones rápidas: "Curvar" todavía no existe; una medida desbloqueada se ve igual que una bloqueada en el lienzo.
- No se probó con un lápiz ni una tablet reales (rechazo de palma, instalación): solo con eventos simulados y
  Chrome de escritorio.

## Lo que NO incluye

- Guardar en línea o sincronizar entre dispositivos (la copia automática es solo de este navegador).
- Ponerle nombre al dibujo.
- Exportar a otros formatos (DWG, etc.) o incluir una imagen de fondo.
- Backend, cuentas o sincronización.
- Medición por Bluetooth.
- Ángulos distintos de 0°, 45° y 90° al enderezar.
- Mover círculos, textos, puertas o ventanas a mano (las puertas y ventanas siguen a su línea).
- Unir un trazo nuevo con líneas existentes.
- Atajos para deshacer/rehacer (Ctrl+Z).
