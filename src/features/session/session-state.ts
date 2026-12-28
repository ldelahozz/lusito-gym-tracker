import type { useActiveSession } from './useActiveSession'

/** Lo que entrega el motor de la sesion a cada pieza de la pantalla. */
export type ActiveSessionState = ReturnType<typeof useActiveSession>
