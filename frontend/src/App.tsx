import { useEffect, useState, type ReactNode } from 'react'
import {
  Activity, ArrowDownRight, ArrowUpRight, Bell, BookOpen, CalendarDays,
  Check, CircleDollarSign, Clock3, GraduationCap,
  LayoutDashboard, LogOut, Menu, MoreHorizontal, Settings, Users, Wallet, Wifi, X,
} from 'lucide-react'
import {
  Area, AreaChart, Bar, BarChart, CartesianGrid, Cell, Pie, PieChart,
  ResponsiveContainer, Tooltip, XAxis, YAxis,
} from 'recharts'
import { api } from './lib/api'
import { useAuth } from './auth/AuthProvider'
import { AuthPage } from './pages/AuthPage'
import { FinancePage } from './pages/FinancePage'
import { StaffPage } from './pages/StaffPage'
import { StudentsPage } from './pages/StudentsPage'
import { AttendancePage, ProgressPage, TutorDashboardPage } from './pages/TutorPages'
import { SettingsPage } from './pages/SettingsPage'
import { AssignmentsPage } from './pages/AssignmentsPage'
import { StudentPortalPage } from './pages/StudentPortalPage'
import { PublicSite } from './pages/PublicSite'
import './App.css'

type DashboardData = {
  stats: {
    students: number; new_intakes: number; intake_change: number
    active_enrollments: number; active_courses: number; staff: number
    attendance_rate: number; fees_collected: number; outstanding_fees: number
    income: number; expenses: number; net: number
  }
  intake_trend: { month: string; intakes: number }[]
  course_distribution: { name: string; learners: number }[]
  attendance_trend: { day: string; present: number; absent: number }[]
  finance_trend: { month: string; income: number; expenses: number }[]
  recent_enrollments: { id: number; student: string; student_code: string; course: string; status: string; date: string }[]
  updated_at: string
}

const courseColors = ['#0649c9', '#b88a5a', '#6f95e8', '#d3ad83', '#7893ca']
const money = new Intl.NumberFormat('en-NG', { style: 'currency', currency: 'NGN', maximumFractionDigits: 0 })
const number = new Intl.NumberFormat('en-NG')

function App() {
  const { user, loading: authLoading, logout } = useAuth()
  const [dashboard, setDashboard] = useState<DashboardData | null>(null)
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(true)
  const [menuOpen, setMenuOpen] = useState(false)
  const [notificationsOpen, setNotificationsOpen] = useState(false)
  const [notifications, setNotifications] = useState<NotificationItem[]>([])
  const [unreadCount, setUnreadCount] = useState(0)
  const [attendanceRefresh, setAttendanceRefresh] = useState(0)
  const [activePage, setActivePage] = useState('dashboard')
  const [publicPath, setPublicPath] = useState(() => window.location.pathname)
  const isAdmin = user?.roles.includes('administrator') ?? false
  const isFinance = user?.roles.includes('Finance Officer') ?? false
  const isTutor = user?.roles.some((role) => role.endsWith('Tutor')) ?? false
  const isStudent = user?.roles.includes('Student') ?? false

  useEffect(() => {
    const syncPath = () => setPublicPath(window.location.pathname)
    window.addEventListener('popstate', syncPath)
    return () => window.removeEventListener('popstate', syncPath)
  }, [])

  function navigatePublic(path: string) {
    window.history.pushState({}, '', path)
    setPublicPath(window.location.pathname)
    const hash = window.location.hash.slice(1)
    if (hash) window.setTimeout(() => document.getElementById(hash)?.scrollIntoView({ behavior: 'smooth' }), 50)
    else window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  async function signOut() {
    await logout()
    navigatePublic('/')
  }

  async function loadNotifications() {
    try {
      const { data } = await api.get<{ data: NotificationItem[]; unread_count: number }>('/notifications')
      setNotifications(data.data); setUnreadCount(data.unread_count)
    } catch { /* Notifications should not block a user's workspace. */ }
  }

  const loadDashboard = () => {
    setLoading(true)
    setError('')
    api.get<DashboardData>('/dashboard')
      .then(({ data }) => setDashboard(data))
      .catch(() => setError('We couldn’t reach the dashboard data. Check that the Laravel API is running, then try again.'))
      .finally(() => setLoading(false))
  }

  useEffect(() => { if (user && isAdmin && activePage === 'dashboard') loadDashboard() }, [user, isAdmin, activePage])
  useEffect(() => { setActivePage('dashboard'); setDashboard(null) }, [user?.id])
  useEffect(() => {
    if (!user) return
    void loadNotifications()
    const timer = window.setInterval(() => void loadNotifications(), 30_000)
    return () => window.clearInterval(timer)
  }, [user?.id])

  async function openNotification(item: NotificationItem) {
    try { await api.post(`/notifications/${item.id}/read`) } catch { /* Keep navigation available if marking read fails. */ }
    setNotifications((current) => current.map((entry) => entry.id === item.id ? { ...entry, read_at: new Date().toISOString() } : entry))
    setUnreadCount((count) => Math.max(0, count - (item.read_at ? 0 : 1)))
    const destination = item.link === 'staff' && !isAdmin ? 'dashboard'
      : item.link === 'finance' && !(isAdmin || isFinance) ? 'dashboard'
      : item.link === 'students' && !(isAdmin || isTutor) ? 'dashboard'
      : item.link === 'assignments' ? (isStudent ? 'assignments' : isTutor || isAdmin ? 'assignments' : 'dashboard')
      : item.link === 'progress' ? (isStudent ? 'progress' : isTutor || isAdmin ? 'progress' : 'dashboard')
      : item.link === 'attendance' ? (isStudent || isTutor || isAdmin ? 'attendance' : 'dashboard')
      : item.link
    setActivePage(destination)
    if (destination === 'attendance') setAttendanceRefresh((value) => value + 1)
    setNotificationsOpen(false)
  }

  async function markAllRead() {
    try { await api.post('/notifications/read-all'); setUnreadCount(0); setNotifications((current) => current.map((item) => ({ ...item, read_at: item.read_at ?? new Date().toISOString() }))) } catch { /* Leave the list visible for a retry. */ }
  }

  const today = new Intl.DateTimeFormat('en-NG', {
    weekday: 'long', month: 'long', day: 'numeric', year: 'numeric',
  }).format(new Date())
  const hour = new Date().getHours()
  const greeting = hour < 12 ? 'Good morning' : hour < 17 ? 'Good afternoon' : 'Good evening'
  const pageTitle: Record<string, string> = { dashboard: isStudent ? 'My learning' : 'Dashboard', students: 'Students', attendance: 'Attendance', progress: 'Student progress', finance: 'Income & expenses', staff: 'Staff & roles', settings: 'Settings', assignments: isStudent ? 'Assignments' : 'Assignments' }

  if (authLoading) return <div className="app-loading">Opening your secure workspace…</div>
  if (!user) {
    if (publicPath === '/sign-in' || publicPath === '/sign-up') return <AuthPage key={publicPath} initialMode={publicPath === '/sign-up' ? 'signup' : 'login'} onNavigate={navigatePublic} />
    const page = publicPath === '/about' ? 'about' : publicPath === '/contact' ? 'contact' : 'home'
    return <PublicSite page={page} onNavigate={navigatePublic} />
  }

  return (
    <div className="app-shell">
      <aside className={`sidebar ${menuOpen ? 'sidebar-open' : ''}`}>
        <div className="brand-lockup">
          <div className="brand-mark logo-mark"><img src="/hope-empire-logo.png" alt="HOPE EMPIRE INTL logo" /></div>
          <div className="brand-copy"><strong>HE Campus</strong><span>HOPE EMPIRE INTL</span></div>
          <button className="icon-button sidebar-close" onClick={() => setMenuOpen(false)} aria-label="Close menu"><X size={18} /></button>
        </div>
        <div className="sidebar-label">WORKSPACE</div>
        <nav className="side-nav" aria-label="Main navigation">
          {isStudent
            ? <><NavItem active={activePage === 'dashboard'} label="My learning" icon={<LayoutDashboard size={18} />} onClick={() => setActivePage('dashboard')} /><NavItem active={activePage === 'attendance'} label="My attendance" icon={<CalendarDays size={18} />} onClick={() => setActivePage('attendance')} /><NavItem active={activePage === 'assignments'} label="Assignments" icon={<BookOpen size={18} />} onClick={() => setActivePage('assignments')} /><NavItem active={activePage === 'progress'} label="Performance history" icon={<Activity size={18} />} onClick={() => setActivePage('progress')} /></>
            : <><NavItem active={activePage === 'dashboard'} label="Dashboard" icon={<LayoutDashboard size={18} />} onClick={() => setActivePage('dashboard')} />
              {(isAdmin || isTutor) && <NavItem active={activePage === 'students'} label="Students" icon={<Users size={18} />} onClick={() => setActivePage('students')} />}
              {(isAdmin || isTutor) && <NavItem active={activePage === 'attendance'} label="Attendance" icon={<CalendarDays size={18} />} onClick={() => setActivePage('attendance')} />}
              {isTutor && <NavItem active={activePage === 'progress'} label="Student progress" icon={<BookOpen size={18} />} onClick={() => setActivePage('progress')} />}
              {(isAdmin || isTutor) && <NavItem active={activePage === 'assignments'} label="Assignments" icon={<ClipboardListIcon />} onClick={() => setActivePage('assignments')} />}</>}
        </nav>
        {(isAdmin || isFinance) && <><div className="sidebar-label management-label">MANAGEMENT</div><nav className="side-nav" aria-label="Management navigation">
          {(isAdmin || isFinance) && <NavItem active={activePage === 'finance'} label="Income & expenses" icon={<Wallet size={18} />} onClick={() => setActivePage('finance')} />}
          {isAdmin && <NavItem active={activePage === 'staff'} label="Staff & roles" icon={<GraduationCap size={18} />} onClick={() => setActivePage('staff')} />}
        </nav></>}
        <div className="sidebar-spacer" />
        <div className="sidebar-help">
          <div className="help-orbit"><GraduationCap size={20} /></div>
          <strong>Growing together</strong>
          <p>Every learner has a future worth building.</p>
          <span>HOPE EMPIRE INTL</span>
        </div>
        <button className="profile-row" onClick={() => setActivePage('settings')} title="Open settings">
          <Avatar className="avatar avatar-admin" user={user} />
          <span className="profile-copy"><strong>{user.name}</strong><small>{user.roles[0] ?? 'Staff member'}</small></span>
          <Settings size={15} />
        </button>
        <button className="sidebar-logout" onClick={() => void signOut()}><LogOut size={14} />Sign out</button>
      </aside>

      {menuOpen && <button className="mobile-scrim" onClick={() => setMenuOpen(false)} aria-label="Close navigation" />}

      <main className="main-area" id="dashboard">
        <header className="topbar">
          <button className="icon-button menu-trigger" onClick={() => setMenuOpen(true)} aria-label="Open menu"><Menu size={20} /></button>
          <div className="breadcrumbs"><span>Workspace</span><span className="crumb-slash">/</span><strong>{pageTitle[activePage]}</strong></div>
          <div className="topbar-actions">
            <div className="topbar-divider" />
            <div className="notification-wrap">
              <button className="icon-button notification-button" aria-label={`Notifications${unreadCount ? `, ${unreadCount} unread` : ''}`} aria-expanded={notificationsOpen} onClick={() => { const next = !notificationsOpen; setNotificationsOpen(next); if (next) void loadNotifications() }}><Bell size={18} />{unreadCount > 0 && <i>{unreadCount > 9 ? '9+' : unreadCount}</i>}</button>
              {notificationsOpen && <section className="notification-menu" aria-label="Notifications"><div className="notification-menu-head"><div><strong>Notifications</strong><small>{unreadCount ? `${unreadCount} unread` : 'You are all caught up'}</small></div>{unreadCount > 0 && <button onClick={() => void markAllRead()}>Mark all read</button>}</div><div className="notification-menu-list">{notifications.map((item) => <button key={item.id} className={`notification-item ${item.read_at ? '' : 'unread'}`} onClick={() => void openNotification(item)}><span className="notification-item-dot" /><span><strong>{item.title}</strong><small>{item.message}</small><time>{relativeTime(item.created_at)}</time></span></button>)}{notifications.length === 0 && <div className="notification-empty">New updates about your courses and workspace will appear here.</div>}</div></section>}
            </div>
            <button className="avatar-trigger" onClick={() => setActivePage('settings')} aria-label="Open profile settings" title="Profile and settings"><Avatar className="avatar avatar-top" user={user} /></button>
          </div>
        </header>

        <div className="page-content">
          {activePage === 'dashboard' && isAdmin && <>
          <section className="page-heading">
            <div>
              <div className="eyebrow"><span className="eyebrow-line" /> YOUR CENTRE AT A GLANCE</div>
              <h1>{greeting}<span className="heading-comma">,</span> <span>Admin</span></h1>
              <p className="heading-subtitle">Here’s what’s happening across your learning community.</p>
            </div>
            <div className="heading-tools">
              <div className="date-chip"><CalendarDays size={16} /><span>{today}</span></div>
              <button className="export-button" onClick={loadDashboard} disabled={loading}><Activity size={16} /> Refresh data</button>
            </div>
          </section>

          {error && <div className="error-banner" role="alert"><Wifi size={17} /><span>{error}</span><button onClick={loadDashboard}>Retry</button></div>}

          <section className="stat-grid" aria-label="Centre summary">
            <StatCard title="Total students" value={dashboard ? number.format(dashboard.stats.students) : '—'} detail="Registered learners" icon={<Users size={18} />} accent="green" loading={loading} onClick={() => setActivePage('students')} />
            <StatCard title="New intakes" value={dashboard ? number.format(dashboard.stats.new_intakes) : '—'} detail="This month" icon={<UsersPlus />} accent="amber" trend={dashboard?.stats.intake_change} loading={loading} onClick={() => setActivePage('students')} />
            <StatCard title="Active enrolments" value={dashboard ? number.format(dashboard.stats.active_enrollments) : '—'} detail={`${dashboard?.stats.active_courses ?? '—'} active courses`} icon={<BookOpen size={18} />} accent="blue" loading={loading} onClick={() => setActivePage('students')} />
            <StatCard title="Attendance rate" value={dashboard ? `${dashboard.stats.attendance_rate}%` : '—'} detail="Month to date" icon={<Check size={18} />} accent="violet" loading={loading} onClick={() => setActivePage('attendance')} />
          </section>

          <section className="chart-grid">
            <article className="panel intake-panel">
              <div className="panel-header"><div><div className="panel-kicker">ENROLMENT</div><h2>Student intake</h2><p>New registrations over the last 6 months</p></div><div className="period-select"><span>Last 6 months</span></div></div>
              <div className="chart-legend"><span><i className="legend-dot intake-dot" /> Student intakes</span><span className={`chart-live ${error ? 'offline' : ''}`}><i /> {error ? 'Connection issue' : 'Live data'}</span></div>
              <div className="intake-chart chart-box"><ResponsiveContainer width="100%" height="100%">
                <AreaChart data={dashboard?.intake_trend ?? []} margin={{ top: 12, right: 8, left: -20, bottom: 0 }}>
                  <defs><linearGradient id="intakeFill" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="#0649c9" stopOpacity={0.2} /><stop offset="90%" stopColor="#0649c9" stopOpacity={0} /></linearGradient></defs>
                  <CartesianGrid vertical={false} stroke="#edf0ee" strokeDasharray="4 5" />
                  <XAxis dataKey="month" axisLine={false} tickLine={false} tick={{ fill: '#87918d', fontSize: 12 }} dy={10} />
                  <YAxis allowDecimals={false} axisLine={false} tickLine={false} tick={{ fill: '#87918d', fontSize: 11 }} />
                  <Tooltip contentStyle={{ border: '1px solid #e8ece9', borderRadius: 12, boxShadow: '0 8px 24px #1b332214' }} />
                  <Area type="monotone" dataKey="intakes" name="New students" stroke="#0649c9" strokeWidth={2.5} fill="url(#intakeFill)" activeDot={{ r: 5, fill: '#0649c9', stroke: '#fff', strokeWidth: 3 }} />
                </AreaChart>
              </ResponsiveContainer>{dashboard && dashboard.stats.students === 0 && <span className="chart-zero-note">Student registrations will build this trend.</span>}</div>
            </article>

            <article className="panel course-panel">
              <div className="panel-header"><div><div className="panel-kicker">LEARNING</div><h2>Course enrolments</h2><p>Active learners by programme</p></div><button className="icon-button panel-more" aria-label="View student enrolments" title="View student enrolments" onClick={() => setActivePage('students')}><MoreHorizontal size={19} /></button></div>
              <div className="course-chart chart-box"><ResponsiveContainer width="100%" height="100%"><PieChart>
                <Pie data={dashboard?.course_distribution ?? []} dataKey="learners" nameKey="name" innerRadius={62} outerRadius={88} paddingAngle={4} stroke="none">
                  {(dashboard?.course_distribution ?? []).map((item, index) => <Cell key={`${item.name}-${index}`} fill={courseColors[index % courseColors.length]} />)}
                </Pie>
                <Tooltip formatter={(value, _name, item) => [value, item.payload.name]} contentStyle={{ border: '1px solid #e8ece9', borderRadius: 12 }} />
              </PieChart></ResponsiveContainer><div className="donut-center"><strong>{dashboard ? number.format(dashboard.stats.active_enrollments) : '—'}</strong><span>LEARNERS</span></div></div>
              {dashboard && !dashboard.course_distribution.some((course) => course.learners > 0) && <span className="donut-zero-note">No active enrolments yet</span>}
              <div className="course-legend">{(dashboard?.course_distribution ?? []).slice(0, 4).map((course, index) => <div className="course-legend-row" key={course.name}><span className="course-name"><i style={{ backgroundColor: courseColors[index % courseColors.length] }} />{course.name}</span><strong>{number.format(course.learners)}</strong></div>)}{!loading && dashboard?.course_distribution.length === 0 && <div className="empty-inline">Course data will appear when courses are added.</div>}</div>
            </article>
          </section>

          <section className="lower-grid">
            <article className="panel attendance-panel">
              <div className="panel-header"><div><div className="panel-kicker">CLASSROOM PULSE</div><h2>Attendance overview</h2><p>Daily attendance for the past week</p></div><div className="attendance-key"><span><i className="present-key" />Present</span><span><i className="absent-key" />Absent</span></div></div>
              <div className="attendance-chart chart-box"><ResponsiveContainer width="100%" height="100%"><BarChart data={dashboard?.attendance_trend ?? []} barGap={5} margin={{ top: 10, right: 6, left: -20, bottom: 0 }}>
                <CartesianGrid vertical={false} stroke="#edf0ee" strokeDasharray="4 5" /><XAxis dataKey="day" axisLine={false} tickLine={false} tick={{ fill: '#87918d', fontSize: 12 }} dy={9} /><YAxis allowDecimals={false} axisLine={false} tickLine={false} tick={{ fill: '#87918d', fontSize: 11 }} /><Tooltip cursor={{ fill: '#f4f7f5' }} contentStyle={{ border: '1px solid #e8ece9', borderRadius: 12 }} /><Bar dataKey="present" name="Present" fill="#0649c9" radius={[5, 5, 0, 0]} maxBarSize={22} /><Bar dataKey="absent" name="Absent" fill="#b88a5a" radius={[5, 5, 0, 0]} maxBarSize={22} />
              </BarChart></ResponsiveContainer>{dashboard && dashboard.attendance_trend.every((day) => day.present + day.absent === 0) && <span className="chart-zero-note">Attendance will appear after tutors mark a class.</span>}</div>
            </article>
            <article className="panel finances-panel">
              <div className="panel-header"><div><div className="panel-kicker">CENTRE FINANCES</div><h2>Fee summary</h2><p>A quick view of course payments</p></div><div className="money-icon"><CircleDollarSign size={18} /></div></div>
              <div className="fee-summary collected"><span className="fee-icon"><ArrowDownRight size={17} /></span><div><span>Collected this month</span><strong>{dashboard ? money.format(dashboard.stats.fees_collected) : '—'}</strong></div></div>
              <div className="fee-summary outstanding"><span className="fee-icon"><Clock3 size={17} /></span><div><span>Outstanding balance</span><strong>{dashboard ? money.format(dashboard.stats.outstanding_fees) : '—'}</strong></div></div>
              <div className="finance-footer"><span>Active courses</span><strong>{dashboard ? number.format(dashboard.stats.active_courses) : '—'}</strong><span className="finance-separator" /><span>Staff</span><strong>{dashboard ? number.format(dashboard.stats.staff) : '—'}</strong></div>
            </article>
          </section>

          <section className="panel dashboard-finance-panel">
            <div className="panel-header"><div><div className="panel-kicker">CENTRE CASH FLOW</div><h2>Income vs expenses</h2><p>Monthly totals from student payments and recorded transactions.</p></div><div className="finance-chart-legend"><span><i className="income-legend" />Income</span><span><i className="expense-legend" />Expenses</span></div></div>
            <div className="dashboard-finance-chart"><ResponsiveContainer width="100%" height="100%"><BarChart data={dashboard?.finance_trend ?? []} barGap={5} margin={{ top: 10, right: 10, left: -17, bottom: 0 }}><CartesianGrid vertical={false} stroke="#edf0ee" strokeDasharray="4 5" /><XAxis dataKey="month" axisLine={false} tickLine={false} tick={{ fill: '#87918d', fontSize: 11 }} dy={8} /><YAxis axisLine={false} tickLine={false} tick={{ fill: '#87918d', fontSize: 10 }} tickFormatter={(value) => value === 0 ? '₦0' : `₦${Math.round(Number(value) / 1000)}k`} /><Tooltip formatter={(value) => money.format(Number(value))} contentStyle={{ border: '1px solid #e8ece9', borderRadius: 12 }} /><Bar dataKey="income" name="Income" fill="#0649c9" radius={[5, 5, 0, 0]} maxBarSize={22} /><Bar dataKey="expenses" name="Expenses" fill="#b88a5a" radius={[5, 5, 0, 0]} maxBarSize={22} /></BarChart></ResponsiveContainer>{dashboard && dashboard.finance_trend.every((month) => month.income === 0 && month.expenses === 0) && <span className="chart-zero-note">No finance entries yet. This chart updates when income or expenses are recorded.</span>}</div>
          </section>

          <section className="panel recent-panel">
            <div className="panel-header recent-header"><div><div className="panel-kicker">LATEST ACTIVITY</div><h2>Recent enrolments</h2><p>New learners joining the centre</p></div><button className="view-all-button" onClick={() => setActivePage('students')}>View all <ArrowUpRight size={15} /></button></div>
            <div className="table-wrap"><table><thead><tr><th>STUDENT</th><th>STUDENT ID</th><th>COURSE</th><th>ENROLLED</th><th>STATUS</th></tr></thead><tbody>
              {(dashboard?.recent_enrollments ?? []).map((row, index) => <tr key={row.id}><td><span className={`table-avatar avatar-color-${index % 5}`}>{initials(row.student)}</span><strong className="student-name">{row.student}</strong></td><td><span className="student-id">{row.student_code}</span></td><td>{row.course}</td><td>{new Intl.DateTimeFormat('en-NG', { day: 'numeric', month: 'short', year: 'numeric' }).format(new Date(`${row.date}T00:00:00`))}</td><td><span className={`status-pill ${row.status === 'active' ? 'status-active' : 'status-completed'}`}><i />{row.status}</span></td></tr>)}
              {!loading && dashboard?.recent_enrollments.length === 0 && <tr><td colSpan={5} className="empty-table">No enrolments yet. New student registrations will appear here.</td></tr>}
              {loading && <tr><td colSpan={5} className="empty-table">Loading recent activity…</td></tr>}
            </tbody></table></div>
          </section>

          <footer className="page-footer"><span>© {new Date().getFullYear()} HE Campus <i /> HOPE EMPIRE INTL</span><span>{dashboard ? <>Data updated {new Intl.DateTimeFormat('en-NG', { hour: 'numeric', minute: '2-digit' }).format(new Date(dashboard.updated_at))}</> : 'Connecting to centre data…'} <span className={`footer-status ${error ? 'offline' : ''}`}><i /> {error ? 'Offline' : 'Live'}</span></span></footer>
          </>}
          {activePage === 'dashboard' && isStudent && <StudentPortalPage section="dashboard" />}
          {activePage === 'dashboard' && !isAdmin && !isFinance && !isStudent && <TutorDashboardPage />}
          {(activePage === 'finance' || (activePage === 'dashboard' && isFinance)) && <FinancePage />}
          {activePage === 'students' && <StudentsPage canRegister={isAdmin} />}
          {activePage === 'attendance' && !isStudent && <AttendancePage key={attendanceRefresh} />}
          {activePage === 'progress' && !isStudent && <ProgressPage />}
          {activePage === 'staff' && isAdmin && <StaffPage />}
          {activePage === 'assignments' && isStudent && <StudentPortalPage section="assignments" />}
          {activePage === 'attendance' && isStudent && <StudentPortalPage section="attendance" />}
          {activePage === 'progress' && isStudent && <StudentPortalPage section="progress" />}
          {activePage === 'assignments' && !isStudent && (isAdmin || isTutor) && <AssignmentsPage />}
          {activePage === 'settings' && <SettingsPage />}
        </div>
      </main>
    </div>
  )
}

function StatCard({ title, value, detail, icon, accent, trend, loading, onClick }: {
  title: string; value: string; detail: string; icon: ReactNode; accent: string; trend?: number; loading: boolean; onClick: () => void
}) {
  return <article className="stat-card"><div className="stat-top"><span className={`stat-icon ${accent}`}>{icon}</span><button className="icon-button stat-more" onClick={onClick} aria-label={`Open ${title} records`} title={`Open ${title} records`}><MoreHorizontal size={18} /></button></div><div className={`stat-value ${loading ? 'is-loading' : ''}`}>{value}</div><div className="stat-bottom"><div><strong>{title}</strong><span>{detail}</span></div>{typeof trend === 'number' && <span className={`trend-chip ${trend >= 0 ? 'trend-up' : 'trend-down'}`}>{trend >= 0 ? <ArrowUpRight size={13} /> : <ArrowDownRight size={13} />}{Math.abs(trend)} <small>vs last mo.</small></span>}</div></article>
}

function NavItem({ active, label, icon, onClick }: { active: boolean; label: string; icon: ReactNode; onClick: () => void }) {
  return <button type="button" className={`nav-item ${active ? 'active' : ''}`} onClick={onClick}>{icon}<span>{label}</span>{active && <span className="nav-active-dot" />}</button>
}

function UsersPlus() {
  return <span className="user-plus-icon"><Users size={17} /><i>+</i></span>
}

function ClipboardListIcon() { return <BookOpen size={18} /> }

type NotificationItem = { id: string; kind: string; title: string; message: string; link: string; read_at: string | null; created_at: string }

function Avatar({ className, user }: { className: string; user: { name: string; avatar_data?: string | null } }) {
  return <span className={`${className} ${user.avatar_data ? 'avatar-image' : ''}`}>{user.avatar_data ? <img key={user.avatar_data} src={user.avatar_data} alt="" /> : initials(user.name)}</span>
}

function relativeTime(value: string) {
  const minutes = Math.max(0, Math.floor((Date.now() - new Date(value).getTime()) / 60_000))
  if (minutes < 1) return 'Just now'
  if (minutes < 60) return `${minutes}m ago`
  const hours = Math.floor(minutes / 60)
  if (hours < 24) return `${hours}h ago`
  return `${Math.floor(hours / 24)}d ago`
}

function initials(name: string) {
  return name.split(' ').slice(0, 2).map((part) => part.charAt(0)).join('').toUpperCase()
}

export default App
