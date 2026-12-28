import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom'
import { ArrowLeft } from 'lucide-react'
import { AppMark } from './AppMark'
import { ChromeContext } from './chrome-context'
import { NAV_ITEMS, SETTINGS_ITEM, type NavItem } from './nav'
import { SyncIndicator } from './SyncIndicator'
import { SyncProblemBanner } from './SyncProblemBanner'
import { cn } from '@/core/ui/cn'
import { applyPendingUpdate } from '@/core/appUpdate'
import { UpdateBanner } from './UpdateBanner'

const ALL_ITEMS = [...NAV_ITEMS, SETTINGS_ITEM]

function useSectionTitle(): string {
  const { pathname } = useLocation()
  return ALL_ITEMS.find((item) => pathname.startsWith(item.to))?.label ?? 'Lusito Gym'
}

/**
 * Hacia donde se desliza la pantalla nueva: entre secciones, segun su orden en
 * la barra (a la derecha entra desde la derecha); dentro de una seccion, hacia
 * adentro al entrar a un detalle y hacia afuera al volver.
 */
function useScreenMotion(): { key: string; dir: number } {
  const { pathname } = useLocation()
  const previous = useRef<{ pathname: string; key: string; dir: number } | null>(null)
  if (previous.current?.pathname === pathname) return previous.current

  const sectionIndex = (path: string) => ALL_ITEMS.findIndex((item) => path.startsWith(item.to))
  const before = previous.current?.pathname ?? pathname
  const from = sectionIndex(before)
  const to = sectionIndex(pathname)
  let dir = 0
  if (from !== to) dir = to > from ? 1 : -1
  else if (before !== pathname) dir = pathname.length >= before.length ? 1 : -1

  previous.current = { pathname, key: pathname, dir }
  return previous.current
}

function SideLink({ to, label, icon: Icon }: NavItem) {
  return (
    <NavLink
      to={to}
      className={({ isActive }) =>
        cn(
          'flex items-center gap-3 h-12 px-3 rounded-control text-body transition-colors duration-150',
          isActive ? 'bg-accent-soft text-accent-hi font-semibold' : 'text-muted hover:text-text hover:bg-elevated',
        )
      }
    >
      <Icon size={20} strokeWidth={1.75} />
      {label}
    </NavLink>
  )
}

/** Navegacion lateral: solo en pantallas anchas (PC). */
function SideNav() {
  return (
    <aside className="hidden md:flex md:w-60 lg:w-64 shrink-0 flex-col gap-6 border-r border-line/50 bg-canvas sticky top-0 h-dvh px-4 py-6">
      <div className="flex items-center gap-3 px-2">
        <AppMark size={36} />
        <div className="min-w-0">
          <p className="font-display text-body font-bold leading-tight truncate">Lusito Gym</p>
          <p className="text-xs text-muted leading-tight">Tracker</p>
        </div>
      </div>

      <nav className="flex flex-col gap-1">
        {NAV_ITEMS.map((item) => (
          <SideLink key={item.to} {...item} />
        ))}
      </nav>

      <div className="mt-auto flex flex-col gap-4">
        <SideLink {...SETTINGS_ITEM} />
        <div className="px-3">
          <SyncIndicator withLabel />
        </div>
      </div>
    </aside>
  )
}

/** Navegacion inferior: solo en celular. */
function BottomNav() {
  return (
    <nav className="md:hidden fixed inset-x-0 bottom-0 z-20 border-t border-line/50 bg-canvas pb-safe">
      <div className="flex px-2">
        {NAV_ITEMS.map(({ to, label, icon: Icon }) => (
          <NavLink
            key={to}
            to={to}
            className={({ isActive }) =>
              cn(
                'flex-1 flex flex-col items-center justify-center gap-1 h-16 text-xs transition-colors duration-150',
                isActive ? 'text-accent-hi font-semibold' : 'text-muted',
              )
            }
          >
            <Icon size={23} strokeWidth={1.9} />
            {label}
          </NavLink>
        ))}
      </div>
    </nav>
  )
}

/** Barra de arriba en celular: donde estas, si ya se guardo en la nube, y Ajustes. */
function TopBar() {
  const title = useSectionTitle()
  const navigate = useNavigate()
  const location = useLocation()
  const inSettings = location.pathname.startsWith(SETTINGS_ITEM.to)
  const SettingsIcon = SETTINGS_ITEM.icon
  const round = 'grid size-12 shrink-0 place-items-center rounded-full text-soft active:bg-elevated'

  return (
    <header className="md:hidden sticky top-0 z-10 bg-canvas pt-safe">
      {/* El alto va adentro: afuera se suma la barra de la hora del iPhone. */}
      <div className="flex h-14 items-center gap-1 px-4">
        {inSettings && (
          <button
            type="button"
            aria-label="Volver"
            className={cn(round, '-ml-3')}
            // Si se entro directo a Ajustes no hay a donde volver: se va a Hoy.
            onClick={() => (location.key === 'default' ? navigate('/entrenar') : navigate(-1))}
          >
            <ArrowLeft size={22} />
          </button>
        )}
        <h1 className="min-w-0 flex-1 truncate text-[22px] font-bold tracking-tight">{title}</h1>
        <SyncIndicator />
        {!inSettings && (
          <NavLink to={SETTINGS_ITEM.to} aria-label={SETTINGS_ITEM.label} className={cn(round, '-mr-3')}>
            <SettingsIcon size={22} strokeWidth={1.75} />
          </NavLink>
        )}
      </div>
    </header>
  )
}

export function AppShell() {
  const motion = useScreenMotion()
  // Cada pantalla empieza desde arriba, no a la altura en que quedo la anterior.
  // Con llaves a proposito: scrollTo devuelve una promesa y un efecto no debe devolver nada.
  useLayoutEffect(() => {
    window.scrollTo(0, 0)
  }, [motion.key])
  // Cambiar de pantalla es buen momento para estrenar una version pendiente.
  useEffect(() => {
    applyPendingUpdate()
  }, [motion.key])
  const [hideHeader, setHideHeader] = useState(false)
  const [hideNav, setHideNav] = useState(false)
  const chrome = useMemo(
    () => ({ hideHeader, setHideHeader, hideNav, setHideNav }),
    [hideHeader, hideNav],
  )

  return (
    <ChromeContext.Provider value={chrome}>
      <div className="min-h-full flex">
        <SideNav />

        <div className="flex-1 flex flex-col min-w-0">
          {!hideHeader && <TopBar />}

          <main className={cn('flex-1 min-w-0 overflow-x-clip md:pb-0', hideNav ? 'pb-0' : 'pb-[calc(5rem+env(safe-area-inset-bottom))]')}>
            {!hideHeader && <UpdateBanner />}
            {!hideHeader && <SyncProblemBanner />}
            {/* Cada pantalla entra deslizandose un poco: se nota de donde vienes y a donde vas. */}
            <div key={motion.key} className="animate-screen-in" style={{ '--dir': motion.dir } as React.CSSProperties}>
              <Outlet />
            </div>
          </main>
        </div>

        {!hideNav && <BottomNav />}
      </div>
    </ChromeContext.Provider>
  )
}
