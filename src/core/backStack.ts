/**
 * El boton Atras del celular cierra la ventana abierta, en lugar de sacarte de
 * la pantalla.
 *
 * Mientras hay alguna ventana, se agrega UNA entrada al historial del navegador.
 * Atras la consume y cierra la ventana de encima. Si la ventana se cierra con su
 * boton, la entrada se quita sola. Todo se acomoda un instante despues, porque un
 * menu suele cerrarse y abrir otra ventana (o cambiar de pantalla) en el mismo toque.
 */
type BrowserLike = {
  state: () => unknown
  push: (state: unknown) => void
  back: () => void
  onPop: (listener: () => void) => void
  later: (run: () => void) => void
}

const MARK = 'lgtWindow'
const isMark = (state: unknown) => typeof state === 'object' && state !== null && MARK in state

export function createBackStack(browser: BrowserLike) {
  const open: Array<() => void> = []
  let pushed = false
  /** Un "atras" pedido por nosotros, en camino: no debe cerrar nada. */
  let returning = false

  const settle = () => {
    if (returning) return
    if (open.length > 0 && !pushed) {
      const current = browser.state()
      browser.push({ ...(typeof current === 'object' ? current : null), [MARK]: true })
      pushed = true
    } else if (open.length === 0 && pushed) {
      pushed = false
      // Si ya se cambio de pantalla, esa entrada quedo atras y volver desharia el cambio.
      if (isMark(browser.state())) {
        returning = true
        browser.back()
      }
    }
  }

  browser.onPop(() => {
    if (returning) returning = false
    else if (pushed) {
      pushed = false
      open[open.length - 1]?.()
    }
    browser.later(settle)
  })

  /** Registra una ventana abierta. Devuelve como quitarla al cerrarse. */
  return (close: () => void): (() => void) => {
    open.push(close)
    browser.later(settle)
    return () => {
      const at = open.lastIndexOf(close)
      if (at >= 0) open.splice(at, 1)
      browser.later(settle)
    }
  }
}

let register: ReturnType<typeof createBackStack> | undefined

export function closeWithBack(close: () => void): () => void {
  register ??= createBackStack({
    state: () => window.history.state,
    push: (state) => window.history.pushState(state, ''),
    back: () => window.history.back(),
    onPop: (listener) => window.addEventListener('popstate', listener),
    later: (run) => window.setTimeout(run, 0),
  })
  return register(close)
}
