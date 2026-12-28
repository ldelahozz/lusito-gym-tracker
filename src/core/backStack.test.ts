import { describe, expect, it, vi } from 'vitest'
import { createBackStack } from './backStack'

/** Un navegador de mentira: historial, boton Atras y "un instante despues". */
function fakeBrowser() {
  const entries: unknown[] = [{ screen: 'inicio' }]
  let listener = () => {}
  let queue: Array<() => void> = []
  const flush = () => {
    while (queue.length > 0) {
      const now = queue
      queue = []
      now.forEach((run) => run())
    }
  }
  const back = () => {
    entries.pop()
    listener()
  }
  const register = createBackStack({
    state: () => entries[entries.length - 1],
    push: (state) => entries.push(state),
    back: () => queue.push(back),
    onPop: (next) => (listener = next),
    later: (run) => queue.push(run),
  })
  return { entries, register, flush, pressBack: () => { back(); flush() } }
}

describe('boton Atras con ventanas', () => {
  it('cierra la ventana y se queda en la misma pantalla', () => {
    const browser = fakeBrowser()
    let unregister = () => {}
    const close = vi.fn(() => unregister())
    unregister = browser.register(close)
    browser.flush()
    browser.pressBack()
    expect(close).toHaveBeenCalledTimes(1)
    expect(browser.entries).toEqual([{ screen: 'inicio' }])
  })

  it('cerrar con el boton de la ventana no deja entradas de sobra', () => {
    const browser = fakeBrowser()
    const close = vi.fn()
    const unregister = browser.register(close)
    browser.flush()
    unregister()
    browser.flush()
    expect(close).not.toHaveBeenCalled()
    expect(browser.entries).toEqual([{ screen: 'inicio' }])
  })

  it('un menu que abre otra ventana no la cierra', () => {
    const browser = fakeBrowser()
    const closeMenu = browser.register(vi.fn())
    browser.flush()
    closeMenu()
    const second = vi.fn()
    browser.register(second)
    browser.flush()
    expect(second).not.toHaveBeenCalled()
    browser.pressBack()
    expect(second).toHaveBeenCalledTimes(1)
  })

  it('si la ventana lleva a otra pantalla, no la deshace', () => {
    const browser = fakeBrowser()
    const unregister = browser.register(vi.fn())
    browser.flush()
    unregister()
    browser.entries.push({ screen: 'otra' })
    browser.flush()
    expect(browser.entries[browser.entries.length - 1]).toEqual({ screen: 'otra' })
  })
})
