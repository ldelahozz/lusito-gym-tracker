# Lusito Gym Tracker — notas para Claude

App web instalable (PWA) para registrar entrenamientos de gimnasio. Celular para entrenar,
PC para armar rutinas y ver progreso. Funciona sin internet y se sincroniza sola.

- En línea: https://ldelahozz.github.io/lusito-gym-tracker/
- Repo: `ldelahozz/lusito-gym-tracker` (público). Cada push a `main` publica sola
  (`.github/workflows/deploy.yml`: typecheck, lint, test, build y GitHub Pages).
- El README explica funciones, sincronización, invitados, respaldo y fuentes de las pautas.

## Cómo trabajar con Luis

- Luis es el dueño y **no programa**. Hablarle en español, sin jerga; si hace falta un término
  técnico, definirlo en palabras simples.
- Cuando la decisión es suya: 2 o 3 opciones con una recomendación clara.
- **Cada `git push` necesita su aprobación explícita**, aunque haya aprobado otros antes.
- Después de cada cambio: `npm run typecheck`, `npm run lint`, `npm run test` (y `npm run build`
  antes de publicar). Tras publicar, confirmar que el sitio en línea sirve el mismo
  `assets/index-*.js` que `dist/index.html`.
- Ideas que ya rechazó (no volver a proponer): calculadora de discos, calentamiento automático
  con porcentajes del peso de trabajo.

## Reglas fijas

- Solo tema oscuro (azul noche). **Nada blanco** en ningún lado. **Sin rojo ni verde**. Colores
  solo desde los tokens de `src/styles/index.css`.
- Color liso y pocas cajas (lo pidió Luis): sin degradados ni brillos, listas con una línea entre renglones en vez
  de tarjetas, y un solo botón azul por pantalla.
- Barra de abajo con tres secciones: Hoy (`/entrenar`), Rutinas y Progreso. Ajustes va arriba, en el engrane
  (`SETTINGS_ITEM` en `src/app/nav.ts`).
- Cada color significa algo: cielo = calentamiento y esfuerzo fácil, azul = trabajo y botones,
  violeta = récords, orquídea = notas y esfuerzo al límite. La guía para el usuario está en
  `ColorGuideCard.tsx`; si cambia un significado, cambiarla también.
- Cada rutina tiene su color (`Routine.tone`, reparto automático en `src/core/logic/tones.ts`).
  Se pinta poniendo `data-tone` en un contenedor y usando `surface-tone`, `bg-tone-soft`, etc.
- Letra: títulos y números con `font-display` (Archivo), lo demás Inter. Notas y explicaciones
  con `note-text`, que es más ligera.
- Claves de Firebase solo en `.env.local` (variables `VITE_FIREBASE_*`, ver `.env.example`),
  nunca en el código. El repo no debe contener claves ni datos de entrenamiento.
- Primero el dispositivo: todo se guarda local al instante y se sube después. En conflicto
  **gana el celular** (`src/core/logic/conflict.ts`).
- Textos de la app en español con acentos. Comentarios del código en español, sin acentos.
- Registrar una serie tiene que poder hacerlo una persona mayor sin equivocarse: preguntas en
  palabras simples, el botón dice lo que va a guardar, un doble toque no guarda dos veces, los
  números raros se preguntan (`src/core/logic/setCheck.ts`) y guardar o borrar se deshace. Lo que
  se usa poco va en el menú de tres puntos, nunca junto al botón de guardar.
- La meta semanal (`weekGoal.ts`) cuenta cualquier día y nunca regaña: sin rachas, sin medallas y sin
  decir cuántos días faltó. El resumen final dice en qué mejoró, no en qué bajó (`plainProgress.ts`).
- Las pautas que se muestran (descansos, RIR, subir de peso, proteína, calorías) llevan fuente
  en `src/core/help.ts`. No agregar consejos sin fuente.

## Mapa del código

- `src/core/logic/` lógica pura, cada archivo con su `.test.ts`. Lo nuevo con lógica va aquí.
- `src/core/sync/` espejo de Firestore (`DataProvider.tsx`), sincronización incremental por
  cursores (`cursors.ts`, `logic/deltaSync.ts`), colecciones en `collections.ts`.
- `src/core/model/types.ts` tipos de todos los registros y ajustes.
- `src/core/ui/` componentes base. `src/features/` pantallas (session = Hoy y el entrenamiento).
- Dibujos de ejercicios: `public/ejercicios/<clave>-0.webp` (inicio) y `-1.webp` (final), 708 px,
  fondo `#0b0f1e`. El nombre del ejercicio se liga a su clave en `src/core/logic/exerciseArt.ts`;
  los muestra `src/core/ui/ExerciseArt.tsx` y, en Entrenar, `ExerciseGuideButton.tsx`. Para agregar
  uno: las dos imágenes y una línea en ese archivo. Hechos con Gemini: chat nuevo por ejercicio,
  un dibujo ya hecho como referencia de estilo, y la postura final editando la primera.
- Nombres en español: `ART_NAMES` en `exerciseArt.ts`. Lo guardado no se reescribe: todo lo que se
  muestre pasa por `displayName()` / `exerciseName()`, nunca por `exercise.name`. Lo que la persona
  renombra lleva `ownName` y se respeta. Un dibujo nuevo necesita su nombre y su músculo (hay pruebas).
- Elegir ejercicio (`ExercisePicker.tsx`, `exerciseLibrary.ts`): por dibujo y sin escribir. El orden se
  fija al abrir (nada se mueve bajo el dedo) y no se ofrece como nuevo un dibujo que ya existe en el
  catálogo, porque partiría el historial.
- Rutina: una sola meta para todas las series (`TargetEditor.tsx`); distinta por serie es opcional.
  El descanso va con la ruedita siempre a la vista (la pidió Luis): no esconderla ni cambiarla por botones.
- Músculos de cada ejercicio: `src/core/logic/muscles.ts`, por la clave del dibujo; `Exercise.muscles`
  es lo que la persona corrige en el catálogo y manda. Las 10 series son referencia suave: no pintar
  como falla a quien no llega.
- De la guía ACSM 2026 solo se leyó el resumen: no habla de descansos ni de cuánto subir, por eso esas
  ayudas siguen citando la de 2009.
- `firestore.rules`: acceso por lista de invitados (`guests/{correo}`). Si cambian, Luis tiene
  que pegarlas a mano en la consola de Firebase (explicarle los clics).

## Detalles que ya costaron tiempo

- Actualizaciones (`src/core/appUpdate.ts`): la versión nueva se baja sola y recarga la página,
  salvo si se está entrenando o escribiendo; ahí espera al cambio de pantalla. La versión que se
  muestra es la fecha del último commit (no la hora de compilar, que cambiaría los archivos).
- Un efecto de React no debe devolver `window.scrollTo(...)`: en Chrome nuevo es una promesa y la
  app se queda en blanco. Usar llaves.
- Animaciones de pantalla con `animation-fill-mode: backwards`: un `transform` que se queda
  aplicado rompe las barras `position: fixed` de adentro. Las barras fijas van con
  `createPortal(document.body)`.
- Tamaño de texto con `zoom` en `<html>` (`src/core/textSize.ts`): las posiciones calculadas con
  `getBoundingClientRect` hay que dividirlas entre ese zoom.
- El RIR de hoy nunca llega marcado (`SetDraft.rir` es null): casi nadie corrige lo ya lleno, y de
  ese dato sale la sugerencia de peso. Si falta, el botón de guardar lo dice.
- Mientras se descansa, el registro de la serie que sigue queda cerrado (`visibleRowKey`): si se
  abre antes, el tiempo pasa a la cabecera. El descanso (`RestPanel.tsx`) ocupa el lugar de la serie:
  nada flota encima de "Guardar".
- Entrenar muestra una serie a la vez. La lógica vive en `useActiveSession.ts` y el descanso en
  `useRestTimer.ts`; `ActiveSession.tsx` solo pinta. Debe caber sin desplazarse en 375 × 667: el dibujo
  toma el espacio que sobra. El botón principal va siempre abajo y es uno solo (`MainAction`).
- Nada debe regresar al calentamiento a quien lo saltó (`openKeyAfterRemoval`).
- Series de la sesión (`setRows.ts`): cada una tiene su lugar y nunca se esconde una registrada
  (`slotsOf`). Borrar deja el lugar libre, no renumera. Hechas una de trabajo, los calentamientos
  que falten ya no se piden (`nextRowKey`). Agregar y quitar va a la vista (`SetChips.tsx`), no en
  el menú. Los conteos usan las series de hoy, no las de la rutina.
- Toda ventana pasa por `Modal`: ahí se registra el botón Atrás del celular (`src/core/backStack.ts`).
- Si la nube rechaza un guardado, el estado es `problem` y se ofrece reintentar; no ocultarlo.
- "Deshacer" la ultima serie vive en `UndoStrip.tsx` y dura hasta guardar la siguiente; no ponerlo
  en un aviso que se va solo. Las sesiones sin series se descartan y no cuentan (`sessionsWithSets`).
- Temporizador flotante (`src/core/floatingTimer.ts`): video en "imagen en imagen" dibujado en
  un canvas. Solo abre con un toque real (en pruebas automáticas usar un clic real, no JS).
- Windows: `npm run build` a veces falla con EPERM en `dist/favicon.svg`; borrar `dist` y
  repetir. Algunos archivos dan EBUSY al escribir; reintentar. Cuidado con finales de línea CRLF.
- Para probar pantallas sin iniciar sesión: una página temporal con datos simulados
  (DataContext y AuthContext falsos) servida por `npm run dev`; borrarla al terminar.
  Servidor de prueba: `lusito-gym-dev` en `.claude/launch.json` (puerto 5177).
