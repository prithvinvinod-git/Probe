import { useMemo, useState } from 'react'
import {
  Activity,
  AlertTriangle,
  ArrowRight,
  Box,
  CheckCircle2,
  ChevronRight,
  Circle,
  Clock3,
  Code2,
  ExternalLink,
  FileCode2,
  FlaskConical,
  Globe,
  LayoutDashboard,
  Link2,
  Map,
  Package,
  Play,
  Search,
  Settings,
  ShieldAlert,
  TerminalSquare,
  XCircle,
} from 'lucide-react'
import clsx from 'clsx'

type Page = 'overview' | 'runs' | 'run' | 'studio' | 'map' | 'packs' | 'settings'

type RunStatus = 'passed' | 'failed' | 'flaky' | 'running' | 'queued'

type Run = {
  id: string
  spec: string
  suite: string
  status: RunStatus
  duration: string
  when: string
  branch: string
  trigger: string
}

const runs: Run[] = [
  { id: '#482', spec: 'checkout/apply-coupon.spec.ts', suite: 'checkout', status: 'passed', duration: '24.3s', when: '2m ago', branch: 'main', trigger: 'manual' },
  { id: '#481', spec: 'auth/login.spec.ts', suite: 'auth', status: 'passed', duration: '11.8s', when: '18m ago', branch: 'main', trigger: 'scan plan' },
  { id: '#480', spec: 'cart/update-quantity.spec.ts', suite: 'cart', status: 'failed', duration: '38.1s', when: '1h ago', branch: 'main', trigger: 'manual' },
  { id: '#479', spec: 'search/filters.spec.ts', suite: 'search', status: 'flaky', duration: '52.0s', when: '2h ago', branch: 'main', trigger: 'nightly' },
  { id: '#478', spec: 'smoke/home.spec.ts', suite: 'smoke', status: 'passed', duration: '8.4s', when: '3h ago', branch: 'main', trigger: 'ci' },
  { id: '#477', spec: 'checkout/guest-checkout.spec.ts', suite: 'checkout', status: 'passed', duration: '31.2s', when: '5h ago', branch: 'main', trigger: 'manual' },
]

const navItems: { id: Page; label: string; icon: typeof LayoutDashboard }[] = [
  { id: 'overview', label: 'Overview', icon: LayoutDashboard },
  { id: 'runs', label: 'Runs', icon: Activity },
  { id: 'run', label: 'Run Detail', icon: TerminalSquare },
  { id: 'studio', label: 'Studio', icon: Code2 },
  { id: 'map', label: 'App Map', icon: Map },
  { id: 'packs', label: 'Packs', icon: Package },
  { id: 'settings', label: 'Settings', icon: Settings },
]

function statusColor(status: RunStatus) {
  switch (status) {
    case 'passed': return 'var(--pass)'
    case 'failed': return 'var(--fail)'
    case 'flaky': return 'var(--warn)'
    case 'running': return 'var(--accent)'
    case 'queued': return 'var(--text-muted)'
  }
}

function statusLabel(status: RunStatus) {
  return status.charAt(0).toUpperCase() + status.slice(1)
}

function StatusDot({ status, pulse }: { status: RunStatus; pulse?: boolean }) {
  return <span className={clsx('inline-block rounded-full', pulse && 'pulse-dot')} style={{ width: 7, height: 7, background: statusColor(status), boxShadow: `0 0 0 3px ${statusColor(status)}22` }} />
}

function Badge({ status }: { status: RunStatus }) {
  return (
    <span className="inline-flex items-center gap-2 rounded-full border px-2.5 py-1 text-[12px]" style={{ borderColor: '#2a2a2a', color: statusColor(status), background: 'rgba(255,255,255,0.01)' }}>
      <StatusDot status={status} pulse={status === 'running'} />
      {statusLabel(status)}
    </span>
  )
}

function Panel({ title, action, children, className, bodyClassName }: { title: string; action?: React.ReactNode; children: React.ReactNode; className?: string; bodyClassName?: string }) {
  return (
    <section className={clsx('panel-card rounded-[10px] border', className)} style={{ background: 'var(--bg-subtle)', borderColor: 'var(--border)', boxShadow: 'var(--shadow-card)' }}>
      <div className="flex items-center justify-between gap-4 border-b px-5 py-4 min-h-[56px]" style={{ borderColor: '#1a1a1a' }}>
        <h2 className="text-[14px] font-medium tracking-[-0.01em] text-[var(--text)]">{title}</h2>
        {action ? <div className="flex items-center gap-2 shrink-0">{action}</div> : null}
      </div>
      <div className={bodyClassName}>{children}</div>
    </section>
  )
}

function Button({ children, variant = 'secondary', size = 'md', onClick, icon }: { children: React.ReactNode; variant?: 'primary' | 'secondary' | 'ghost' | 'danger'; size?: 'sm' | 'md'; onClick?: () => void; icon?: React.ReactNode }) {
  const styles: Record<string, React.CSSProperties> = {
    primary: { background: '#ededed', color: '#000', border: '1px solid #ededed', boxShadow: '0 1px 2px rgba(0,0,0,0.25)' },
    secondary: { background: '#0f0f0f', color: '#ededed', border: '1px solid #2a2a2a' },
    ghost: { background: 'transparent', color: '#a1a1a1', border: '1px solid transparent' },
    danger: { background: 'rgba(229,72,77,0.08)', color: '#ff7a7f', border: '1px solid rgba(229,72,77,0.28)' },
  }
  return (
    <button onClick={onClick} className={clsx('btn-base inline-flex items-center justify-center gap-2 rounded-[8px] font-medium', size === 'sm' ? 'h-8 px-3 text-[12px]' : 'h-9 px-4 text-[13px]')} style={styles[variant]}>
      {icon ? <span className="flex items-center justify-center shrink-0" style={{ width: 14, height: 14 }}>{icon}</span> : null}
      <span>{children}</span>
    </button>
  )
}

function StatCard({ label, value, note, noteColor }: { label: string; value: string; note: string; noteColor?: string }) {
  return (
    <div className="panel-card rounded-[10px] border p-5 min-h-[136px] flex flex-col justify-between" style={{ background: 'var(--bg-subtle)', borderColor: 'var(--border)', boxShadow: 'var(--shadow-card)' }}>
      <div className="mono text-[11px] font-medium tracking-[0.08em] text-[var(--text-muted)] uppercase">{label}</div>
      <div>
        <div className="mt-4 text-[30px] font-semibold tracking-[-0.04em] leading-none text-[var(--text)]">{value}</div>
        <div className="mt-3 text-[12px] leading-5" style={{ color: noteColor || 'var(--text-secondary)' }}>{note}</div>
      </div>
    </div>
  )
}

export default function App() {
  const [page, setPage] = useState<Page>('overview')
  const [selectedRunId, setSelectedRunId] = useState('#480')
  const [logTab, setLogTab] = useState<'logs' | 'console' | 'network' | 'errors'>('logs')
  const [studioTab, setStudioTab] = useState<'spec' | 'diff'>('diff')
  const selectedRun = useMemo(() => runs.find(r => r.id === selectedRunId) || runs[0], [selectedRunId])

  return (
    <div className="min-h-screen" style={{ background: 'var(--bg)' }}>
      <div className="flex min-h-screen">
        {/* Sidebar */}
        <aside className="flex w-[248px] shrink-0 flex-col border-r px-4 py-6" style={{ borderColor: '#1a1a1a', background: '#000' }}>
          <div className="px-2.5 pt-1">
            <div className="flex items-center gap-2.5">
              <div className="flex h-8 w-8 items-center justify-center rounded-[8px] border text-[13px] font-semibold" style={{ borderColor: '#2a2a2a', background: '#0d0d0d', color: '#ededed', boxShadow: 'inset 0 1px 0 rgba(255,255,255,0.04)' }}>P</div>
              <span className="text-[17px] font-semibold tracking-[-0.04em] text-[var(--text)]">probe</span>
            </div>
            <div className="mono mt-2.5 text-[10px] tracking-[0.1em] text-[var(--text-muted)]">AI PLAYWRIGHT WORKBENCH</div>
          </div>

          <nav className="mt-8 flex flex-col gap-1.5">
            {navItems.map((item) => {
              const Icon = item.icon
              const active = page === item.id
              return (
                <button key={item.id} onClick={() => setPage(item.id)}
                  className="nav-item flex items-center gap-3 rounded-[8px] px-3 py-2.5 text-left text-[13px]"
                  style={{ background: active ? '#141414' : 'transparent', color: active ? '#ededed' : '#9a9a9a', border: `1px solid ${active ? '#242424' : 'transparent'}` }}>
                  <Icon size={15} strokeWidth={1.8} style={{ color: active ? '#ededed' : '#6f6f6f', flexShrink: 0 }} />
                  <span className={active ? 'font-medium tracking-[-0.01em]' : 'tracking-[-0.01em]'}>{item.label}</span>
                </button>
              )
            })}
          </nav>

          <div className="mt-auto pt-6">
            <div className="rounded-md border p-3" style={{ borderColor: 'var(--border)', background: 'var(--bg-subtle)' }}>
              <div className="flex items-center gap-2 text-[12px] text-[var(--text-secondary)]">
                <span className="inline-block h-2 w-2 rounded-full" style={{ background: 'var(--pass)', boxShadow: '0 0 0 3px rgba(80,227,194,0.12)' }} />
                Local core connected
              </div>
              <div className="mono mt-2 text-[11px] text-[var(--text-muted)]">localhost:4310 · postgres ok</div>
            </div>
            <div className="mt-4 flex items-center gap-3 px-2">
              <div className="flex h-7 w-7 items-center justify-center rounded-full border text-[11px] font-medium" style={{ borderColor: '#2a2a2a', background: '#111', color: '#a1a1a1' }}>P</div>
              <div>
                <div className="text-[12px] text-[var(--text)]">Prithvi</div>
                <div className="text-[11px] text-[var(--text-muted)]">Local workspace</div>
              </div>
            </div>
          </div>
        </aside>

        {/* Main */}
        <div className="flex min-w-0 flex-1 flex-col">
          {/* Top bar */}
          <header className="sticky top-0 z-20 flex items-center justify-between gap-4 border-b px-7 py-3" style={{ borderColor: '#1a1a1a', background: 'rgba(0,0,0,0.78)', backdropFilter: 'saturate(140%) blur(14px)', minHeight: 60 }}>
            <div className="flex items-center gap-3 min-w-0">
              <div className="flex items-center gap-2 text-[13px] min-w-0">
                <span className="font-medium text-[var(--text)] tracking-[-0.01em]">shop-demo</span>
                <span className="mono text-[#444]">/</span>
                <span className="text-[var(--text-secondary)] truncate">{navItems.find(n => n.id === page)?.label}</span>
              </div>
              <span className="inline-flex items-center gap-2 rounded-full border px-2.5 py-1 text-[11px] shrink-0" style={{ borderColor: '#222', background: '#0a0a0a', color: '#9a9a9a' }}>
                <span className="h-1.5 w-1.5 rounded-full" style={{ background: 'var(--pass)', boxShadow: '0 0 0 3px rgba(80,227,194,0.10)' }} />
                staging
              </span>
              <span className="hidden md:inline-flex items-center gap-2 rounded-full border px-2.5 py-1 mono text-[11px] shrink-0" style={{ borderColor: '#1f1f1f', background: '#0a0a0a', color: '#777' }}>
                <Globe size={12} />
                http://localhost:3000
              </span>
            </div>
            <div className="flex items-center gap-2.5">
              <div className="hidden sm:flex items-center gap-2.5 rounded-[8px] border px-3 h-9 text-[12px]" style={{ borderColor: '#222', background: '#0a0a0a', color: '#7a7a7a', minWidth: 220 }}>
                <Search size={13} />
                <span>Search...</span>
                <span className="kbd ml-auto">⌘K</span>
              </div>
              <span className="hidden lg:inline-flex items-center rounded-[8px] border px-3 h-9 mono text-[12px]" style={{ borderColor: '#222', background: '#0a0a0a', color: '#9a9a9a' }}>model: gpt-4o</span>
              <Button variant="primary" icon={<Play size={13} fill="currentColor" />} onClick={() => setPage('run')}>Run URL</Button>
            </div>
          </header>

          {/* Content */}
          <main className="flex-1 overflow-auto px-8 py-7">
            {page === 'overview' && <Overview onOpenRun={(id) => { setSelectedRunId(id); setPage('run') }} onNavigate={setPage} />}
            {page === 'runs' && <RunsPage onOpenRun={(id) => { setSelectedRunId(id); setPage('run') }} />}
            {page === 'run' && <RunDetail run={selectedRun} logTab={logTab} setLogTab={setLogTab} onBack={() => setPage('runs')} onOpenStudio={() => setPage('studio')} />}
            {page === 'studio' && <Studio tab={studioTab} setTab={setStudioTab} />}
            {page === 'map' && <AppMap />}
            {page === 'packs' && <Packs />}
            {page === 'settings' && <SettingsPage />}
          </main>
        </div>
      </div>
    </div>
  )
}

function Overview({ onOpenRun, onNavigate }: { onOpenRun: (id: string) => void; onNavigate: (p: Page) => void }) {
  return (
    <div className="mx-auto max-w-[1440px] animate-in">
      <div className="flex items-start justify-between gap-6">
        <div>
          <p className="mono text-[11px] tracking-[0.1em] text-[var(--text-muted)] uppercase">Workspace / shop-demo</p>
          <h1 className="mt-3 text-[34px] font-semibold tracking-[-0.045em] text-[var(--text)] leading-[1.1]">Overview</h1>
          <p className="mt-3 text-[14px] leading-6 text-[var(--text-secondary)] max-w-[640px]">Scan a web app, generate Playwright specs, and watch runs live — all local.</p>
        </div>
        <div className="flex items-center gap-2.5 pt-2 shrink-0">
          <Button variant="secondary" icon={<FileCode2 size={14} />} onClick={() => onNavigate('studio')}>Open Studio</Button>
          <Button variant="primary" icon={<Play size={13} fill="currentColor" />} onClick={() => onNavigate('run')}>New run</Button>
        </div>
      </div>

      {/* URL scan bar */}
      <div className="mt-8 flex items-center gap-3">
        <div className="flex min-w-0 flex-1 items-center gap-3 rounded-[10px] border px-4 h-11" style={{ background: '#0a0a0a', borderColor: '#222' }}>
          <Globe size={15} color="#666" />
          <span className="mono text-[13px] text-[var(--text-muted)]">https://</span>
          <span className="mono text-[13px] text-[var(--text)] truncate">shop.demo.local</span>
          <span className="ml-auto hidden md:inline-flex items-center rounded-md border px-2 py-1 mono text-[10px]" style={{ borderColor: '#2a2a2a', color: '#666', background: '#0d0d0d' }}>target</span>
        </div>
        <Button variant="primary" icon={<ArrowRight size={14} />}>Scan & Generate</Button>
      </div>

      {/* Pipeline strip */}
      <div className="mt-4 flex items-center gap-2 rounded-[10px] border px-4 py-3" style={{ background: 'rgba(255,255,255,0.015)', borderColor: '#191919' }}>
        {['Scan', 'Plan', 'Generate', 'Run', 'Report'].map((step, i) => (
          <div key={step} className="flex items-center gap-2">
            <span className="inline-flex items-center gap-2 rounded-md px-2.5 py-1.5 text-[12px]" style={{ color: i < 4 ? '#a8a8a8' : '#ededed', background: i === 4 ? '#141414' : 'transparent', border: `1px solid ${i === 4 ? '#262626' : 'transparent'}` }}>
              <span className="mono text-[10px]" style={{ color: i < 4 ? '#50e3c2' : '#777' }}>{i < 4 ? '✓' : '5'}</span>
              {step}
            </span>
            {i < 4 && <ChevronRight size={14} color="#383838" />}
          </div>
        ))}
        <span className="ml-auto text-[12px] text-[var(--text-muted)]">Last full loop: <span className="text-[var(--text-secondary)]">#482 passed</span></span>
      </div>

      {/* Stats */}
      <div className="mt-6 grid grid-cols-4 gap-3">
        <StatCard label="Pass rate" value="94.2%" note="+2.1% from last week" noteColor="var(--pass)" />
        <StatCard label="Last run" value="Passed" note="#482 · 2m 14s ago" noteColor="var(--text-secondary)" />
        <StatCard label="Flaky tests" value="3" note="2 new this week" noteColor="var(--warn)" />
        <StatCard label="Open findings" value="7" note="3 a11y · 4 link health" noteColor="var(--text-secondary)" />
      </div>

      <div className="mt-6 grid grid-cols-[2fr_1fr] gap-3">
        <Panel title="Recent runs" action={<button onClick={() => onNavigate('runs')} className="text-[13px] text-[var(--text-muted)] hover:text-[var(--text)] transition-colors">View all →</button>} bodyClassName="p-0">
          <div className="grid grid-cols-[110px_minmax(0,1fr)_130px_110px_90px] gap-4 border-b px-5 py-3 mono text-[11px] tracking-[0.08em] text-[var(--text-muted)] uppercase items-center" style={{ borderColor: '#191919' }}>
            <span>Run</span><span>Spec</span><span>Status</span><span>Duration</span><span className="text-right">When</span>
          </div>
          {runs.slice(0, 5).map((r) => (
            <button key={r.id} onClick={() => onOpenRun(r.id)} className="row-hover grid w-full grid-cols-[110px_minmax(0,1fr)_130px_110px_90px] gap-4 border-b px-5 py-4 text-left items-center" style={{ borderColor: '#141414' }}>
              <span className="mono text-[13px] text-[var(--text)]">{r.id}</span>
              <span className="mono text-[12px] text-[var(--text-secondary)] truncate pr-2">{r.spec}</span>
              <span className="flex items-center"><Badge status={r.status} /></span>
              <span className="mono text-[12px] text-[var(--text-muted)] tabular-nums">{r.duration}</span>
              <span className="text-[12px] text-[var(--text-muted)] text-right">{r.when}</span>
            </button>
          ))}
        </Panel>

        <Panel title="Needs attention" action={<span className="rounded-full border px-2 py-0.5 mono text-[10px]" style={{ borderColor: '#2a2a2a', color: '#888' }}>4</span>} bodyClassName="p-0">
          {[
            { icon: XCircle, color: 'var(--fail)', title: 'cart/update-quantity.spec.ts', desc: 'Selector timeout — button not found after add-to-cart.', tag: 'Fail' },
            { icon: AlertTriangle, color: 'var(--warn)', title: 'search/filters.spec.ts', desc: 'Flaky: intermittent network idle on filter apply.', tag: 'Flaky' },
            { icon: ShieldAlert, color: '#a1a1a1', title: 'A11y: missing form labels', desc: '/checkout — 2 inputs without associated labels.', tag: 'A11y' },
            { icon: Link2, color: '#a1a1a1', title: 'Broken link detected', desc: '/pricing → 404 /plans/enterprise', tag: 'Link' },
          ].map((item, i) => {
            const Icon = item.icon
            return (
              <div key={i} className="flex gap-3 border-b px-5 py-4" style={{ borderColor: '#141414' }}>
                <Icon size={15} style={{ color: item.color, marginTop: 2, flexShrink: 0 }} />
                <div className="min-w-0 flex-1">
                  <div className="flex items-center justify-between gap-3">
                    <div className="truncate text-[13px] font-medium text-[var(--text)]">{item.title}</div>
                    <span className="mono text-[10px]" style={{ color: item.color }}>{item.tag}</span>
                  </div>
                  <div className="mt-1 text-[12px] leading-5 text-[var(--text-muted)]">{item.desc}</div>
                </div>
              </div>
            )
          })}
        </Panel>
      </div>
    </div>
  )
}

function RunsPage({ onOpenRun }: { onOpenRun: (id: string) => void }) {
  return (
    <div className="mx-auto max-w-[1440px] animate-in">
      <div className="flex items-end justify-between gap-6">
        <div>
          <p className="mono text-[11px] tracking-[0.08em] text-[var(--text-muted)] uppercase">Workspace / shop-demo</p>
          <h1 className="mt-3 text-[32px] font-semibold tracking-[-0.04em] text-[var(--text)]">Runs</h1>
          <p className="mt-2 text-[14px] text-[var(--text-secondary)]">Execution history, status, and evidence for every spec run.</p>
        </div>
        <div className="flex items-center gap-2">
          <Button variant="secondary" icon={<Search size={14} />}>Filter</Button>
          <Button variant="primary" icon={<Play size={14} fill="currentColor" />}>Run spec</Button>
        </div>
      </div>

      <div className="mt-6 flex items-center gap-2">
        {['All runs', 'Failed', 'Flaky', 'Passed'].map((t, i) => (
          <button key={t} className="rounded-md px-3 py-1.5 text-[13px]" style={{ background: i === 0 ? '#111' : 'transparent', color: i === 0 ? '#ededed' : '#888', border: `1px solid ${i === 0 ? '#2a2a2a' : 'transparent'}` }}>{t}</button>
        ))}
      </div>

      <Panel title="All runs" className="mt-4" action={<span className="text-[12px] text-[var(--text-muted)]">{runs.length} runs</span>} bodyClassName="p-0">
        <div className="grid grid-cols-[100px_minmax(0,1fr)_140px_130px_100px_100px_90px] gap-4 border-b px-5 py-3 mono text-[11px] tracking-[0.08em] text-[var(--text-muted)] uppercase items-center" style={{ borderColor: '#191919' }}>
          <span>Run</span><span>Spec</span><span>Suite</span><span>Status</span><span>Duration</span><span>Trigger</span><span className="text-right">When</span>
        </div>
        {runs.map((r) => (
          <button key={r.id} onClick={() => onOpenRun(r.id)} className="row-hover grid w-full grid-cols-[100px_minmax(0,1fr)_140px_130px_100px_100px_90px] gap-4 border-b px-5 py-4 text-left items-center" style={{ borderColor: '#141414' }}>
            <span className="mono text-[13px] text-[var(--text)]">{r.id}</span>
            <span className="mono text-[12px] text-[var(--text-secondary)] truncate pr-2">{r.spec}</span>
            <span className="text-[12px] text-[var(--text-muted)]">{r.suite}</span>
            <span className="flex items-center"><Badge status={r.status} /></span>
            <span className="mono text-[12px] text-[var(--text-muted)] tabular-nums">{r.duration}</span>
            <span className="text-[12px] text-[var(--text-muted)]">{r.trigger}</span>
            <span className="text-[12px] text-[var(--text-muted)] text-right">{r.when}</span>
          </button>
        ))}
      </Panel>
    </div>
  )
}

function RunDetail({ run, logTab, setLogTab, onBack, onOpenStudio }: { run: Run; logTab: 'logs'|'console'|'network'|'errors'; setLogTab: (t: 'logs'|'console'|'network'|'errors') => void; onBack: () => void; onOpenStudio: () => void }) {
  const steps = [
    { name: 'Navigate to /cart', status: 'passed', time: '1.2s', detail: 'page.goto(http://localhost:3000/cart)' },
    { name: 'Add item to cart', status: 'passed', time: '2.8s', detail: 'click [data-testid="add-to-cart"]' },
    { name: 'Open coupon field', status: 'passed', time: '0.9s', detail: 'click [data-testid="coupon-toggle"]' },
    { name: 'Apply coupon SAVE10', status: run.status === 'failed' ? 'failed' : 'passed', time: run.status === 'failed' ? '30.0s' : '3.1s', detail: run.status === 'failed' ? 'locator.click: Timeout 30000ms exceeded waiting for getByRole("button", { name: "Apply" })' : 'fill + click apply' },
    { name: 'Verify discount applied', status: run.status === 'failed' ? 'queued' : 'passed', time: run.status === 'failed' ? '—' : '1.4s', detail: run.status === 'failed' ? 'Skipped — previous step failed' : 'expect(order-total).toContain("-$10.00")' },
  ] as { name: string; status: RunStatus; time: string; detail: string }[]

  return (
    <div className="mx-auto max-w-[1600px] animate-in">
      <button onClick={onBack} className="mb-4 inline-flex items-center gap-2 text-[13px] text-[var(--text-muted)] hover:text-[var(--text)]">
        <ChevronRight size={14} style={{ transform: 'rotate(180deg)' }} /> Back to runs
      </button>

      <div className="flex items-start justify-between gap-6">
        <div>
          <div className="flex items-center gap-3">
            <p className="mono text-[11px] tracking-[0.08em] text-[var(--text-muted)] uppercase">Run {run.id}</p>
            <Badge status={run.status} />
          </div>
          <h1 className="mt-3 text-[28px] font-semibold tracking-[-0.03em] text-[var(--text)]">{run.spec}</h1>
          <p className="mt-2 mono text-[12px] text-[var(--text-muted)]">shop-demo · main · {run.trigger} · {run.duration} · {run.when}</p>
        </div>
        <div className="flex items-center gap-2">
          <Button variant="secondary" icon={<ExternalLink size={14} />}>Open report</Button>
          <Button variant="secondary" icon={<Code2 size={14} />} onClick={onOpenStudio}>Open in Studio</Button>
          <Button variant="primary" icon={<Play size={14} fill="currentColor" />}>Re-run</Button>
        </div>
      </div>

      <div className="mt-6 grid grid-cols-[1.6fr_1fr] gap-3">
        {/* Live browser / preview */}
        <Panel title="Live browser" action={<div className="flex items-center gap-2"><span className="inline-flex items-center gap-2 text-[12px] text-[var(--text-secondary)]"><StatusDot status={run.status === 'failed' ? 'failed' : 'passed'} /> {run.status === 'failed' ? 'Stopped at failure' : 'Completed'}</span></div>} bodyClassName="p-0">
          <div className="border-b px-4 py-2.5 flex items-center gap-2" style={{ borderColor: '#1a1a1a', background: '#050505' }}>
            <div className="flex items-center gap-1.5 mr-2">
              <span className="h-2.5 w-2.5 rounded-full bg-[#333]" />
              <span className="h-2.5 w-2.5 rounded-full bg-[#333]" />
              <span className="h-2.5 w-2.5 rounded-full bg-[#333]" />
            </div>
            <div className="flex-1 rounded-md border px-3 py-1.5 mono text-[11px] text-[var(--text-muted)]" style={{ borderColor: '#1f1f1f', background: '#0a0a0a' }}>
              http://localhost:3000/cart
            </div>
            <span className="mono text-[10px] text-[var(--text-muted)]">1280×720</span>
          </div>
          {/* Mock browser viewport */}
          <div className="relative p-5" style={{ background: '#050505' }}>
            <div className="overflow-hidden rounded-md border" style={{ borderColor: '#1f1f1f', background: '#fff' }}>
              <div style={{ height: 420, background: 'linear-gradient(180deg,#fafafa 0%,#f2f2f2 100%)', color: '#111', fontFamily: 'Geist, sans-serif', position: 'relative' }}>
                <div style={{ height: 56, borderBottom: '1px solid #e5e5e5', display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '0 24px', background: '#fff' }}>
                  <div style={{ fontWeight: 700, fontSize: 18, letterSpacing: '-0.02em' }}>SHOP</div>
                  <div style={{ display: 'flex', gap: 20, fontSize: 13, color: '#666' }}><span>New</span><span>Men</span><span>Women</span><span style={{ color: '#111', fontWeight: 500 }}>Cart (2)</span></div>
                </div>
                <div style={{ display: 'grid', gridTemplateColumns: '1.7fr 1fr', gap: 24, padding: 28 }}>
                  <div>
                    <div style={{ fontSize: 28, fontWeight: 700, letterSpacing: '-0.03em', marginBottom: 20 }}>Your cart</div>
                    {[
                      { name: 'Canvas Tote', price: '$48.00', meta: 'Natural / One size' },
                      { name: 'Wool Cap', price: '$32.00', meta: 'Black / M' },
                    ].map((p) => (
                      <div key={p.name} style={{ display: 'flex', gap: 16, padding: '16px 0', borderBottom: '1px solid #e5e5e5' }}>
                        <div style={{ width: 72, height: 72, background: '#eaeaea', borderRadius: 6 }} />
                        <div style={{ flex: 1 }}>
                          <div style={{ fontSize: 14, fontWeight: 500 }}>{p.name}</div>
                          <div style={{ fontSize: 12, color: '#777', marginTop: 4 }}>{p.meta}</div>
                        </div>
                        <div style={{ fontSize: 14, fontWeight: 500 }}>{p.price}</div>
                      </div>
                    ))}
                  </div>
                  <div style={{ background: '#fff', border: '1px solid #e5e5e5', borderRadius: 8, padding: 20, height: 'fit-content' }}>
                    <div style={{ fontSize: 14, fontWeight: 600, marginBottom: 16 }}>Order summary</div>
                    <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 13, color: '#555', marginBottom: 10 }}><span>Subtotal</span><span>$80.00</span></div>
                    <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 13, color: '#555', marginBottom: 16 }}><span>Shipping</span><span>Free</span></div>
                    <div style={{ borderTop: '1px solid #e5e5e5', paddingTop: 12, marginBottom: 16 }}>
                      <div style={{ fontSize: 12, color: '#666', marginBottom: 8 }}>Coupon code</div>
                      <div style={{ display: 'flex', gap: 8 }}>
                        <div style={{ flex: 1, height: 38, border: run.status === 'failed' ? '2px solid #e5484d' : '1px solid #ddd', borderRadius: 6, display: 'flex', alignItems: 'center', padding: '0 12px', fontSize: 13, color: '#111', background: '#fff' }}>SAVE10</div>
                        <div style={{ height: 38, padding: '0 14px', borderRadius: 6, background: '#111', color: '#fff', display: 'flex', alignItems: 'center', fontSize: 13, fontWeight: 500, boxShadow: run.status === 'failed' ? '0 0 0 3px rgba(229,72,77,0.2)' : 'none' }}>Apply</div>
                      </div>
                      {run.status === 'failed' && <div style={{ marginTop: 8, fontSize: 11, color: '#e5484d' }}>Playwright: locator timed out waiting for visible "Apply" button</div>}
                    </div>
                    <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 14, fontWeight: 600 }}><span>Total</span><span>$80.00</span></div>
                  </div>
                </div>
                {run.status === 'failed' && (
                  <div style={{ position: 'absolute', right: 340, top: 292, width: 86, height: 42, border: '2px solid #e5484d', borderRadius: 8, pointerEvents: 'none' }} />
                )}
              </div>
            </div>
            <div className="mt-3 flex items-center justify-between text-[11px] mono text-[var(--text-muted)]">
              <span>Frame captured at failure · step 4/5</span>
              <span className="inline-flex items-center gap-2"><span className="h-1.5 w-1.5 rounded-full" style={{ background: run.status === 'failed' ? 'var(--fail)' : 'var(--pass)' }} /> trace + screenshot saved</span>
            </div>
          </div>
        </Panel>

        {/* Evidence / summary */}
        <div className="flex flex-col gap-3">
          <Panel title="Evidence" bodyClassName="p-4">
            <div className="space-y-3">
              {[
                { label: 'Screenshot', value: 'failure-step-4.png', ok: true },
                { label: 'Trace', value: 'trace.zip', ok: true },
                { label: 'Video', value: 'run-480.webm', ok: true },
                { label: 'JUnit', value: 'junit.xml', ok: true },
                { label: 'HTML report', value: 'report.html', ok: true },
              ].map((a) => (
                <div key={a.label} className="flex items-center justify-between gap-3 rounded-md border px-3 py-2.5" style={{ borderColor: '#1f1f1f', background: '#050505' }}>
                  <div className="flex items-center gap-3">
                    <FileCode2 size={14} color="#888" />
                    <div>
                      <div className="text-[12px] text-[var(--text)]">{a.label}</div>
                      <div className="mono text-[11px] text-[var(--text-muted)]">{a.value}</div>
                    </div>
                  </div>
                  <CheckCircle2 size={14} color="var(--pass)" />
                </div>
              ))}
            </div>
          </Panel>

          <Panel title="AI summary" bodyClassName="p-4">
            <p className="text-[13px] leading-6 text-[var(--text-secondary)]">
              The run failed on <span className="mono text-[var(--text)]">checkout/apply-coupon.spec.ts</span> after the coupon field was filled. The "Apply" button locator resolved but remained outside the visible viewport / overlapped in the captured frame, causing a 30s click timeout.
            </p>
            <div className="mt-4 rounded-md border p-3" style={{ borderColor: '#1f1f1f', background: '#050505' }}>
              <div className="mono text-[10px] tracking-[0.06em] text-[var(--text-muted)] uppercase">Suggested fix</div>
              <p className="mt-2 text-[12px] leading-5 text-[var(--text-secondary)]">Use <span className="mono text-[var(--text)]">getByRole('button', {'{'} name: 'Apply coupon' {'}'})</span> or add a stable <span className="mono text-[var(--text)]">data-testid</span>. Verify the button is scrolled into view before click.</p>
            </div>
          </Panel>
        </div>
      </div>

      <div className="mt-3 grid grid-cols-[1fr_1.6fr] gap-3">
        <Panel title="Timeline" bodyClassName="p-0">
          {steps.map((s, i) => (
            <div key={i} className="flex gap-3 border-b px-5 py-4" style={{ borderColor: '#141414' }}>
              <div className="mt-0.5">
                {s.status === 'passed' && <CheckCircle2 size={16} color="var(--pass)" />}
                {s.status === 'failed' && <XCircle size={16} color="var(--fail)" />}
                {s.status === 'queued' && <Circle size={16} color="#444" />}
                {s.status === 'running' && <Clock3 size={16} color="var(--accent)" />}
              </div>
              <div className="min-w-0 flex-1">
                <div className="flex items-center justify-between gap-3">
                  <span className="text-[13px] text-[var(--text)]">{s.name}</span>
                  <span className="mono text-[11px] text-[var(--text-muted)]">{s.time}</span>
                </div>
                <p className="mt-1 mono text-[11px] leading-5 truncate" style={{ color: s.status === 'failed' ? '#ff8085' : '#777' }}>{s.detail}</p>
              </div>
            </div>
          ))}
        </Panel>

        <Panel title="Execution details" action={
          <div className="flex items-center gap-1 rounded-md border p-1" style={{ borderColor: '#1f1f1f', background: '#050505' }}>
            {(['logs', 'console', 'network', 'errors'] as const).map((t) => (
              <button key={t} onClick={() => setLogTab(t)} className="rounded px-2.5 py-1 text-[12px] capitalize" style={{ background: logTab === t ? '#161616' : 'transparent', color: logTab === t ? '#ededed' : '#777' }}>{t}</button>
            ))}
          </div>
        } bodyClassName="p-0">
          <div className="mono text-[12px] leading-6 p-4" style={{ background: '#050505', minHeight: 260 }}>
            {logTab === 'logs' && (
              <div className="space-y-1.5">
                <div><span style={{ color: '#666' }}>12:41:03</span> <span style={{ color: '#888' }}>INFO</span> <span style={{ color: '#a1a1a1' }}>Starting run #480 · cart/update-quantity.spec.ts</span></div>
                <div><span style={{ color: '#666' }}>12:41:04</span> <span style={{ color: '#888' }}>INFO</span> <span style={{ color: '#a1a1a1' }}>Browser launched (chromium, headed=false)</span></div>
                <div><span style={{ color: '#666' }}>12:41:05</span> <span style={{ color: '#50e3c2' }}>PASS</span> <span style={{ color: '#a1a1a1' }}>Navigate to /cart (1.2s)</span></div>
                <div><span style={{ color: '#666' }}>12:41:08</span> <span style={{ color: '#50e3c2' }}>PASS</span> <span style={{ color: '#a1a1a1' }}>Add item to cart (2.8s)</span></div>
                <div><span style={{ color: '#666' }}>12:41:09</span> <span style={{ color: '#50e3c2' }}>PASS</span> <span style={{ color: '#a1a1a1' }}>Open coupon field (0.9s)</span></div>
                <div><span style={{ color: '#666' }}>12:41:10</span> <span style={{ color: '#f5a623' }}>WARN</span> <span style={{ color: '#d4d4d4' }}>locator resolved to 2 elements; using first visible</span></div>
                <div><span style={{ color: '#666' }}>12:41:40</span> <span style={{ color: '#e5484d' }}>FAIL</span> <span style={{ color: '#ffb0b3' }}>Timeout 30000ms exceeded waiting for getByRole('button', {'{'} name: 'Apply' {'}'})</span></div>
                <div><span style={{ color: '#666' }}>12:41:40</span> <span style={{ color: '#888' }}>INFO</span> <span style={{ color: '#a1a1a1' }}>Screenshot saved: artifacts/480/failure-step-4.png</span></div>
                <div><span style={{ color: '#666' }}>12:41:41</span> <span style={{ color: '#888' }}>INFO</span> <span style={{ color: '#a1a1a1' }}>Trace saved: artifacts/480/trace.zip</span></div>
              </div>
            )}
            {logTab === 'console' && (
              <div className="space-y-1.5">
                <div><span style={{ color: '#666' }}>12:41:05</span> <span style={{ color: '#f5a623' }}>warn</span> <span style={{ color: '#d4d4d4' }}>[React] Each child in a list should have a unique "key" prop.</span></div>
                <div><span style={{ color: '#666' }}>12:41:08</span> <span style={{ color: '#888' }}>info</span> <span style={{ color: '#a1a1a1' }}>[cart] item_added {'{'}sku:"tote-natural", qty:1{'}'}</span></div>
                <div><span style={{ color: '#666' }}>12:41:10</span> <span style={{ color: '#e5484d' }}>error</span> <span style={{ color: '#ffb0b3' }}>Uncaught TypeError: Cannot read properties of undefined (reading 'discount')</span></div>
              </div>
            )}
            {logTab === 'network' && (
              <div className="space-y-1.5">
                <div className="grid grid-cols-[70px_70px_1fr_70px] gap-3 border-b pb-2 mb-2" style={{ borderColor: '#1a1a1a', color: '#666' }}>
                  <span>STATUS</span><span>METHOD</span><span>URL</span><span>TIME</span>
                </div>
                {[
                  ['200', 'GET', '/api/cart', '182ms', '#50e3c2'],
                  ['200', 'POST', '/api/cart/items', '241ms', '#50e3c2'],
                  ['200', 'GET', '/api/coupons/validate?code=SAVE10', '96ms', '#50e3c2'],
                  ['500', 'POST', '/api/cart/apply-coupon', '412ms', '#e5484d'],
                ].map((r, i) => (
                  <div key={i} className="grid grid-cols-[70px_70px_1fr_70px] gap-3">
                    <span style={{ color: r[4] }}>{r[0]}</span><span style={{ color: '#888' }}>{r[1]}</span><span style={{ color: '#d4d4d4' }} className="truncate">{r[2]}</span><span style={{ color: '#777' }}>{r[3]}</span>
                  </div>
                ))}
              </div>
            )}
            {logTab === 'errors' && (
              <div className="space-y-3">
                <div className="rounded-md border p-3" style={{ borderColor: 'rgba(229,72,77,0.25)', background: 'rgba(229,72,77,0.04)' }}>
                  <div className="text-[12px]" style={{ color: '#ff8085' }}>TimeoutError: locator.click: Timeout 30000ms exceeded.</div>
                  <div className="mt-2 text-[11px] text-[var(--text-muted)]">waiting for getByRole('button', {'{'} name: 'Apply' {'}'})</div>
                  <div className="mt-2 text-[11px] text-[#888]">at cart/update-quantity.spec.ts:42:5</div>
                </div>
                <div className="rounded-md border p-3" style={{ borderColor: 'rgba(229,72,77,0.25)', background: 'rgba(229,72,77,0.04)' }}>
                  <div className="text-[12px]" style={{ color: '#ff8085' }}>HTTP 500 POST /api/cart/apply-coupon</div>
                  <div className="mt-2 text-[11px] text-[var(--text-muted)]">Response: {'{'}"error":"Cannot read properties of undefined (reading 'discount')"{'}'}</div>
                </div>
              </div>
            )}
          </div>
        </Panel>
      </div>
    </div>
  )
}

function Studio({ tab, setTab }: { tab: 'spec'|'diff'; setTab: (t:'spec'|'diff') => void }) {
  const specCode = `import { test, expect } from '@playwright/test';

test.describe('Cart - update quantity', () => {
  test('applies coupon and updates total', async ({ page }) => {
    await page.goto('/cart');

    await page.getByTestId('add-to-cart').click();
    await page.getByRole('button', { name: 'Open coupon' }).click();

    await page.getByLabel('Coupon code').fill('SAVE10');
    await page.getByRole('button', { name: 'Apply coupon' }).click();

    await expect(page.getByTestId('order-total')).toContainText('$72.00');
    await expect(page.getByText('Discount applied')).toBeVisible();
  });
});`

  const diffBefore = `    await page.getByLabel('Coupon code').fill('SAVE10');
-   await page.getByRole('button', { name: 'Apply' }).click();
+   await page.getByRole('button', { name: 'Apply coupon' }).click();

-   await expect(page.getByTestId('order-total')).toContainText('$70.00');
+   await expect(page.getByTestId('order-total')).toContainText('$72.00');
+   await expect(page.getByText('Discount applied')).toBeVisible();`

  return (
    <div className="mx-auto max-w-[1600px] animate-in">
      <div className="flex items-start justify-between gap-6">
        <div>
          <p className="mono text-[11px] tracking-[0.08em] text-[var(--text-muted)] uppercase">Workspace / shop-demo</p>
          <h1 className="mt-3 text-[32px] font-semibold tracking-[-0.04em] text-[var(--text)]">Studio</h1>
          <p className="mt-2 text-[14px] text-[var(--text-secondary)]">Review generated specs, edit safely, and approve changes before they land in your repo.</p>
        </div>
        <div className="flex items-center gap-2">
          <Button variant="secondary" icon={<FlaskConical size={14} />}>Run selected</Button>
          <Button variant="primary" icon={<CheckCircle2 size={14} />}>Approve & Save</Button>
        </div>
      </div>

      <div className="mt-6 grid grid-cols-[280px_1fr] gap-3">
        <Panel title="Specs" action={<span className="mono text-[10px] text-[var(--text-muted)]">12 files</span>} bodyClassName="p-2">
          {[
            { name: 'auth/login.spec.ts', state: 'stable' },
            { name: 'cart/update-quantity.spec.ts', state: 'changed' },
            { name: 'checkout/apply-coupon.spec.ts', state: 'stable' },
            { name: 'checkout/guest-checkout.spec.ts', state: 'stable' },
            { name: 'search/filters.spec.ts', state: 'flaky' },
            { name: 'smoke/home.spec.ts', state: 'stable' },
          ].map((f, i) => (
            <button key={f.name} className="flex w-full items-center gap-3 rounded-md px-3 py-2.5 text-left" style={{ background: i === 1 ? '#141414' : 'transparent', border: `1px solid ${i === 1 ? '#242424' : 'transparent'}` }}>
              <FileCode2 size={14} color={i === 1 ? '#ededed' : '#777'} />
              <div className="min-w-0 flex-1">
                <div className="truncate text-[12px]" style={{ color: i === 1 ? '#ededed' : '#a1a1a1' }}>{f.name}</div>
              </div>
              <span className="h-1.5 w-1.5 rounded-full" style={{ background: f.state === 'changed' ? 'var(--accent)' : f.state === 'flaky' ? 'var(--warn)' : '#333' }} />
            </button>
          ))}
        </Panel>

        <div className="flex flex-col gap-3">
          <Panel title="cart/update-quantity.spec.ts" action={
            <div className="flex items-center gap-2">
              <div className="flex items-center gap-1 rounded-md border p-1" style={{ borderColor: '#1f1f1f', background: '#050505' }}>
                <button onClick={() => setTab('spec')} className="rounded px-2.5 py-1 text-[12px]" style={{ background: tab === 'spec' ? '#161616' : 'transparent', color: tab === 'spec' ? '#ededed' : '#777' }}>Spec</button>
                <button onClick={() => setTab('diff')} className="rounded px-2.5 py-1 text-[12px]" style={{ background: tab === 'diff' ? '#161616' : 'transparent', color: tab === 'diff' ? '#ededed' : '#777' }}>Diff</button>
              </div>
              <span className="rounded-md border px-2.5 py-1 mono text-[11px]" style={{ borderColor: 'rgba(0,112,243,0.3)', color: '#6fb3ff', background: 'rgba(0,112,243,0.08)' }}>2 changes</span>
            </div>
          } bodyClassName="p-0">
            {tab === 'spec' ? (
              <pre className="overflow-auto p-5 mono text-[12px] leading-6" style={{ color: '#d4d4d4', background: '#050505', minHeight: 360 }}><code>{specCode}</code></pre>
            ) : (
              <div className="p-5" style={{ background: '#050505', minHeight: 360 }}>
                <div className="mb-4 flex items-center gap-3 text-[12px]">
                  <span className="text-[var(--text-secondary)]">Review gate:</span>
                  <span className="rounded-full border px-2.5 py-1" style={{ borderColor: 'rgba(245,166,35,0.25)', color: 'var(--warn)', background: 'rgba(245,166,35,0.06)' }}>Approval required before write</span>
                </div>
                <pre className="overflow-auto rounded-md border p-4 mono text-[12px] leading-6" style={{ borderColor: '#1a1a1a', background: '#000' }}>
                  {diffBefore.split('\n').map((line, i) => {
                    const isAdd = line.startsWith('+')
                    const isDel = line.startsWith('-')
                    return <div key={i} style={{ background: isAdd ? 'rgba(80,227,194,0.08)' : isDel ? 'rgba(229,72,77,0.08)' : 'transparent', color: isAdd ? '#9af0da' : isDel ? '#ff9a9e' : '#b8b8b8', padding: '0 8px', margin: '0 -8px' }}>{line}</div>
                  })}
                </pre>
                <div className="mt-4 flex items-center justify-between gap-4 rounded-md border p-4" style={{ borderColor: '#1f1f1f', background: '#0a0a0a' }}>
                  <div>
                    <div className="text-[13px] font-medium text-[var(--text)]">Apply this patch?</div>
                    <div className="mt-1 text-[12px] text-[var(--text-muted)]">Writes to <span className="mono text-[var(--text-secondary)]">tests/cart/update-quantity.spec.ts</span>. You can revert from git.</div>
                  </div>
                  <div className="flex items-center gap-2">
                    <Button variant="ghost">Reject</Button>
                    <Button variant="secondary">Edit</Button>
                    <Button variant="primary" icon={<CheckCircle2 size={14} />}>Approve patch</Button>
                  </div>
                </div>
              </div>
            )}
          </Panel>

          <Panel title="Context used for generation" bodyClassName="p-4">
            <div className="flex flex-wrap gap-2">
              {['route: /cart', 'component: CartPage.tsx', 'component: CouponField.tsx', 'API: POST /api/cart/apply-coupon', 'selector: data-testid=order-total', 'last failure: #480'].map((t) => (
                <span key={t} className="inline-flex items-center rounded-full border px-2.5 py-1 mono text-[11px]" style={{ borderColor: '#242424', background: '#0a0a0a', color: '#a1a1a1' }}>{t}</span>
              ))}
            </div>
          </Panel>
        </div>
      </div>
    </div>
  )
}

function AppMap() {
  const routes = [
    { path: '/', name: 'Home', auth: false, tests: 2, status: 'passed' as RunStatus },
    { path: '/search', name: 'Search', auth: false, tests: 3, status: 'flaky' as RunStatus },
    { path: '/product/:id', name: 'Product detail', auth: false, tests: 1, status: 'passed' as RunStatus },
    { path: '/cart', name: 'Cart', auth: false, tests: 2, status: 'failed' as RunStatus },
    { path: '/checkout', name: 'Checkout', auth: true, tests: 4, status: 'passed' as RunStatus },
    { path: '/login', name: 'Login', auth: false, tests: 2, status: 'passed' as RunStatus },
    { path: '/account', name: 'Account', auth: true, tests: 1, status: 'queued' as RunStatus },
  ]
  return (
    <div className="mx-auto max-w-[1440px] animate-in">
      <div className="flex items-end justify-between gap-6">
        <div>
          <p className="mono text-[11px] tracking-[0.08em] text-[var(--text-muted)] uppercase">Workspace / shop-demo</p>
          <h1 className="mt-3 text-[32px] font-semibold tracking-[-0.04em] text-[var(--text)]">App Map</h1>
          <p className="mt-2 text-[14px] text-[var(--text-secondary)]">Routes and UI surfaces discovered from crawl + repo analysis. Used to ground generation.</p>
        </div>
        <Button variant="secondary" icon={<Globe size={14} />}>Re-scan</Button>
      </div>

      <div className="mt-6 grid grid-cols-[1.2fr_1fr] gap-3">
        <Panel title="Discovered routes" action={<span className="text-[12px] text-[var(--text-muted)]">{routes.length} routes</span>} bodyClassName="p-0">
          <div className="grid grid-cols-[1fr_160px_90px_100px_110px] gap-3 border-b px-5 py-2.5 mono text-[11px] tracking-[0.06em] text-[var(--text-muted)] uppercase" style={{ borderColor: '#1a1a1a' }}>
            <span>Route</span><span>Name</span><span>Auth</span><span>Specs</span><span>Status</span>
          </div>
          {routes.map((r) => (
            <div key={r.path} className="grid grid-cols-[1fr_160px_90px_100px_110px] gap-3 border-b px-5 py-3.5 items-center" style={{ borderColor: '#141414' }}>
              <span className="mono text-[12px] text-[var(--text)]">{r.path}</span>
              <span className="text-[13px] text-[var(--text-secondary)]">{r.name}</span>
              <span className="text-[12px]" style={{ color: r.auth ? '#a1a1a1' : '#666' }}>{r.auth ? 'required' : 'public'}</span>
              <span className="mono text-[12px] text-[var(--text-muted)]">{r.tests}</span>
              <span><Badge status={r.status} /></span>
            </div>
          ))}
        </Panel>

        <Panel title="Coverage snapshot" bodyClassName="p-5">
          <div className="space-y-4">
            {[
              { label: 'Routes covered', value: 86, color: 'var(--pass)' },
              { label: 'Auth flows covered', value: 72, color: 'var(--accent)' },
              { label: 'A11y checks enabled', value: 100, color: '#a1a1a1' },
              { label: 'Link health monitored', value: 100, color: '#a1a1a1' },
            ].map((m) => (
              <div key={m.label}>
                <div className="flex items-center justify-between text-[13px]">
                  <span className="text-[var(--text-secondary)]">{m.label}</span>
                  <span className="mono text-[12px] text-[var(--text)]">{m.value}%</span>
                </div>
                <div className="mt-2 h-1.5 rounded-full" style={{ background: '#1a1a1a' }}>
                  <div className="h-1.5 rounded-full" style={{ width: `${m.value}%`, background: m.color }} />
                </div>
              </div>
            ))}
          </div>
          <div className="mt-6 rounded-md border p-4" style={{ borderColor: '#1f1f1f', background: '#050505' }}>
            <div className="text-[13px] font-medium text-[var(--text)]">Grounding sources</div>
            <div className="mt-3 space-y-2 text-[12px] text-[var(--text-secondary)]">
              <div className="flex items-center gap-2"><CheckCircle2 size={13} color="var(--pass)" /> URL crawl (12 pages, 48 links)</div>
              <div className="flex items-center gap-2"><CheckCircle2 size={13} color="var(--pass)" /> Repo graph (Next.js routes + components)</div>
              <div className="flex items-center gap-2"><CheckCircle2 size={13} color="var(--pass)" /> 6 generated specs mapped to routes</div>
            </div>
          </div>
        </Panel>
      </div>
    </div>
  )
}

function Packs() {
  const packs = [
    { name: 'A11y (axe)', desc: 'Accessibility checks using axe-core. Flags WCAG violations with evidence.', enabled: true, type: 'Built-in' },
    { name: 'Link Health', desc: 'Crawls internal links and reports broken/redirected endpoints.', enabled: true, type: 'Built-in' },
    { name: 'Console & Network Errors', desc: 'Captures console errors and failed network requests during runs.', enabled: true, type: 'Built-in' },
    { name: 'Visual Snapshot (baseline)', desc: 'Captures screenshots for review. Diffing planned for v1.x.', enabled: false, type: 'Planned' },
  ]
  return (
    <div className="mx-auto max-w-[1200px] animate-in">
      <div>
        <p className="mono text-[11px] tracking-[0.08em] text-[var(--text-muted)] uppercase">Workspace / shop-demo</p>
        <h1 className="mt-3 text-[32px] font-semibold tracking-[-0.04em] text-[var(--text)]">Packs</h1>
        <p className="mt-2 text-[14px] text-[var(--text-secondary)]">Built-in quality packs that add evidence to every run. Plugin registry comes later.</p>
      </div>
      <div className="mt-6 space-y-3">
        {packs.map((p) => (
          <div key={p.name} className="flex items-center justify-between gap-6 rounded-lg border p-5" style={{ borderColor: 'var(--border)', background: 'var(--bg-subtle)' }}>
            <div className="flex items-start gap-4">
              <div className="mt-0.5 flex h-9 w-9 items-center justify-center rounded-md border" style={{ borderColor: '#2a2a2a', background: '#111' }}>
                <Box size={16} color="#a1a1a1" />
              </div>
              <div>
                <div className="flex items-center gap-3">
                  <div className="text-[14px] font-medium text-[var(--text)]">{p.name}</div>
                  <span className="rounded-full border px-2 py-0.5 mono text-[10px]" style={{ borderColor: '#2a2a2a', color: '#888' }}>{p.type}</span>
                </div>
                <p className="mt-1 text-[13px] leading-6 text-[var(--text-secondary)]">{p.desc}</p>
              </div>
            </div>
            <div className="flex items-center gap-3">
              <span className="text-[12px]" style={{ color: p.enabled ? 'var(--pass)' : 'var(--text-muted)' }}>{p.enabled ? 'Enabled' : 'Off'}</span>
              <div className="h-5 w-9 rounded-full p-0.5" style={{ background: p.enabled ? 'rgba(80,227,194,0.25)' : '#222', border: `1px solid ${p.enabled ? 'rgba(80,227,194,0.35)' : '#333'}` }}>
                <div className="h-3.5 w-3.5 rounded-full" style={{ background: p.enabled ? 'var(--pass)' : '#666', transform: p.enabled ? 'translateX(16px)' : 'translateX(0)' }} />
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  )
}

function SettingsPage() {
  return (
    <div className="mx-auto max-w-[1000px] animate-in">
      <div>
        <p className="mono text-[11px] tracking-[0.08em] text-[var(--text-muted)] uppercase">Workspace / shop-demo</p>
        <h1 className="mt-3 text-[32px] font-semibold tracking-[-0.04em] text-[var(--text)]">Settings</h1>
        <p className="mt-2 text-[14px] text-[var(--text-secondary)]">Project defaults, model configuration, and local runtime.</p>
      </div>
      <div className="mt-6 space-y-3">
        {[
          { label: 'Target URL', value: 'http://localhost:3000', hint: 'Base URL used for scans and runs.' },
          { label: 'Spec directory', value: './tests/generated', hint: 'Generated specs are written here (real .spec.ts files).' },
          { label: 'AI provider / model', value: 'OpenAI · gpt-4o', hint: 'BYO key. Stored locally via env/keychain.' },
          { label: 'Postgres', value: 'docker://localhost:5432/probe', hint: 'Required. Managed by Docker Compose.' },
          { label: 'Artifacts', value: '.probe/artifacts (local)', hint: 'Screenshots, traces, videos, reports. Redacted by default.' },
        ].map((s) => (
          <div key={s.label} className="rounded-lg border p-5" style={{ borderColor: 'var(--border)', background: 'var(--bg-subtle)' }}>
            <div className="flex items-start justify-between gap-6">
              <div>
                <div className="text-[13px] font-medium text-[var(--text)]">{s.label}</div>
                <div className="mt-1 text-[12px] text-[var(--text-muted)]">{s.hint}</div>
              </div>
              <div className="mono rounded-md border px-3 py-2 text-[12px]" style={{ borderColor: '#2a2a2a', background: '#050505', color: '#d4d4d4' }}>{s.value}</div>
            </div>
          </div>
        ))}
        <div className="rounded-lg border p-5" style={{ borderColor: 'rgba(0,112,243,0.25)', background: 'rgba(0,112,243,0.04)' }}>
          <div className="flex items-start gap-3">
            <ShieldAlert size={16} color="#6fb3ff" style={{ marginTop: 2 }} />
            <div>
              <div className="text-[13px] font-medium text-[var(--text)]">Security defaults (v1)</div>
              <p className="mt-1 text-[12px] leading-6 text-[var(--text-secondary)]">No secrets in specs/prompts/artifacts/DB. SSRF guard on crawl targets. Storage state is local-only. Telemetry is off by default.</p>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
