# SketchPlan

App web personal para dibujar planos a mano alzada, ponerles medidas y enderezarlos.
Fase 1: solo frontend (React + TypeScript + Vite, dibujo en SVG).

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
npm run test
```

## Cómo se usa

1. Arrastra sobre el lienzo para dibujar; el trazo se convierte en líneas rectas.
   Si terminas cerca de donde empezaste, la figura se cierra.
2. Toca una línea para seleccionarla y escribe su medida (m o cm).
3. "Enderezar" lleva a 0°, 45° o 90° las líneas que están a menos de 12° de esos
   ángulos y ajusta los largos medidos. Si las medidas se contradicen, se marcan
   en rojo y el plano no cambia.
4. "Deshacer" y "Rehacer" cubren dibujo, medidas y enderezado.

## Estructura

- `src/domain/`: lógica pura (modelo en mm, simplificación, enderezado, historial) y sus pruebas.
- `src/ui/`: componentes React y lienzo SVG.

## Lo que NO incluye esta fase

- Guardar o abrir planos (se pierden al recargar la página).
- Exportar (PDF, imagen, etc.).
- Backend, cuentas o sincronización.
- Medición por Bluetooth.
- Ángulos distintos de 0°, 45° y 90°.
- Unir un trazo nuevo con líneas existentes, mover o borrar puntos y líneas.
- Zoom y desplazamiento del lienzo.
- Atajos de teclado.
