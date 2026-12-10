import { useEffect, useState, type FormEvent, type ReactNode } from 'react'
import { BookOpen, CalendarDays, Check, ClipboardList, GraduationCap, Users } from 'lucide-react'
import { Area, AreaChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { api } from '../lib/api'
import { localDateToday } from '../lib/date'
import './Pages.css'

type Course = { id: number; name: string; code: string }
type Student = { id: number; name: string; student_code: string; course: string }
type ProgressEntry = { id: number; student: string; student_code: string; course: string; assessment_title: string; score: number | null; max_score: number | null; note: string | null; recorded_at: string }
type TutorData = { view: 'tutor'; user: { name: string; roles: string[] }; stats: { learners: number; courses: number; progress_entries: number; attendance_rate: number }; courses: Course[]; progress_trend: { month: string; average: number }[]; recent_progress: ProgressEntry[] }

export function TutorDashboardPage() {
  const [dashboard, setDashboard] = useState<TutorData | null>(null)
  const [error, setError] = useState('')
  useEffect(() => {
    const load = () => api.get<TutorData>('/dashboard').then(({ data }) => { setDashboard(data); setError('') }).catch(() => setError('Could not load your teaching dashboard.'))
    void load()
    const timer = window.setInterval(() => void load(), 30_000)
    return () => window.clearInterval(timer)
  }, [])

  return <div className="page-stack">
    <section className="page-title-row"><div><span className="page-overline">TUTOR WORKSPACE</span><h1>Your learners</h1><p>Track attendance and learning progress for your assigned courses.</p></div><span className="tutor-role-chip"><GraduationCapIcon />{dashboard?.user.roles.join(' · ') || 'Tutor'}</span></section>
    {error && <div className="page-error">{error}</div>}
    <section className="finance-summary-grid tutor-summary-grid"><Metric icon={<Users size={18} />} label="Assigned learners" value={dashboard?.stats.learners ?? '—'} /><Metric icon={<BookOpen size={18} />} label="Assigned courses" value={dashboard?.stats.courses ?? '—'} /><Metric icon={<ClipboardList size={18} />} label="Progress records" value={dashboard?.stats.progress_entries ?? '—'} /><Metric icon={<Check size={18} />} label="Attendance rate" value={dashboard ? `${dashboard.stats.attendance_rate}%` : '—'} /></section>
    <section className="page-panel"><div className="page-panel-heading"><div><span className="page-overline">LEARNING OUTCOMES</span><h2>Assessment trend</h2><p>Average score as a percentage across your recorded assessments.</p></div></div><div className="finance-chart"><ResponsiveContainer width="100%" height="100%"><AreaChart data={dashboard?.progress_trend ?? []} margin={{ top: 10, right: 10, left: -15, bottom: 0 }}><defs><linearGradient id="scoreFill" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="#0649c9" stopOpacity={0.2} /><stop offset="90%" stopColor="#0649c9" stopOpacity={0} /></linearGradient></defs><CartesianGrid vertical={false} stroke="#edf0ee" strokeDasharray="4 5" /><XAxis dataKey="month" axisLine={false} tickLine={false} tick={{ fill: '#87918d', fontSize: 12 }} dy={8} /><YAxis domain={[0, 100]} unit="%" axisLine={false} tickLine={false} tick={{ fill: '#87918d', fontSize: 10 }} /><Tooltip formatter={(value) => [`${value}%`, 'Average score']} contentStyle={{ border: '1px solid #e8ece9', borderRadius: 12 }} /><Area type="monotone" dataKey="average" name="Average score" stroke="#0649c9" strokeWidth={2.5} fill="url(#scoreFill)" /></AreaChart></ResponsiveContainer>{dashboard?.progress_trend.every((point) => point.average === 0) && <div className="chart-empty-note">Assessment scores will appear here when you record student progress.</div>}</div></section>
    <section className="page-panel"><div className="roster-toolbar"><div><h2>Latest progress records</h2><p>Recent assessments for your learners</p></div></div><div className="wide-table"><table><thead><tr><th>STUDENT</th><th>COURSE</th><th>ASSESSMENT</th><th>SCORE</th><th>RECORDED</th></tr></thead><tbody>{(dashboard?.recent_progress ?? []).map((entry) => <tr key={entry.id}><td><strong className="directory-name">{entry.student}</strong><small className="directory-email">{entry.student_code}</small></td><td>{entry.course}</td><td>{entry.assessment_title}</td><td>{entry.score === null ? '—' : `${entry.score} / ${entry.max_score}`}</td><td>{entry.recorded_at}</td></tr>)}{dashboard && dashboard.recent_progress.length === 0 && <tr><td colSpan={5} className="empty-table">No progress recorded yet. Use Student progress to add your first assessment.</td></tr>}</tbody></table></div></section>
  </div>
}

export function ProgressPage() {
  const [students, setStudents] = useState<Student[]>([])
  const [courses, setCourses] = useState<Course[]>([])
  const [entries, setEntries] = useState<ProgressEntry[]>([])
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [saved, setSaved] = useState('')
  const [form, setForm] = useState({ student_id: '', course_id: '', assessment_title: '', score: '', max_score: '100', note: '', recorded_at: localDateToday() })
  async function load() {
    try {
      const [{ data: studentData }, { data: courseData }, { data: progressData }] = await Promise.all([api.get('/students'), api.get('/courses'), api.get('/progress')])
      setStudents(studentData.data); setCourses(courseData.data); setEntries(progressData.data)
    } catch { setError('Could not load course or learner records.') }
  }
  useEffect(() => { void load() }, [])
  async function submit(event: FormEvent) {
    event.preventDefault(); setBusy(true); setError(''); setSaved('')
    try {
      await api.post('/progress', { ...form, student_id: Number(form.student_id), course_id: Number(form.course_id), score: form.score ? Number(form.score) : null, max_score: form.max_score ? Number(form.max_score) : null })
      setSaved('Progress saved. Your dashboard chart will include this assessment.'); setForm((current) => ({ ...current, assessment_title: '', score: '', note: '' })); await load()
    } catch (reason) {
      const data = (reason as { response?: { data?: { message?: string; errors?: Record<string, string[]> } } }).response?.data
      setError(data?.message ?? (data?.errors ? Object.values(data.errors)[0]?.[0] : undefined) ?? 'Could not save this progress record.')
    } finally { setBusy(false) }
  }
  return <div className="page-stack">
    <section className="page-title-row"><div><span className="page-overline">TUTOR WORKSPACE</span><h1>Student progress</h1><p>Record assessment results and learning notes for your assigned learners.</p></div></section>
    {error && <div className="page-error">{error}</div>}{saved && <div className="page-success"><Check size={16} />{saved}</div>}
    <section className="page-panel"><div className="page-panel-heading"><div><span className="page-overline">NEW ASSESSMENT</span><h2>Record learning progress</h2><p>Only students enrolled in one of your assigned courses can be selected.</p></div></div><form className="data-form transaction-form" onSubmit={submit}>
      <label>Student *<select required value={form.student_id} onChange={(e) => setForm({ ...form, student_id: e.target.value })}><option value="">Choose a learner</option>{students.map((student) => <option key={student.id} value={student.id}>{student.name} · {student.student_code}</option>)}</select></label>
      <label>Course *<select required value={form.course_id} onChange={(e) => setForm({ ...form, course_id: e.target.value })}><option value="">Choose a course</option>{courses.map((course) => <option key={course.id} value={course.id}>{course.name}</option>)}</select></label>
      <label>Assessment *<input required maxLength={140} value={form.assessment_title} onChange={(e) => setForm({ ...form, assessment_title: e.target.value })} placeholder="e.g. HTML fundamentals quiz" /></label>
      <label>Assessment date *<input type="date" required max={localDateToday()} value={form.recorded_at} onChange={(e) => setForm({ ...form, recorded_at: e.target.value })} /></label>
      <label>Score<input type="number" min="0" step="0.5" value={form.score} onChange={(e) => setForm({ ...form, score: e.target.value })} placeholder="Optional" /></label>
      <label>Maximum score<input type="number" min="1" step="0.5" value={form.max_score} onChange={(e) => setForm({ ...form, max_score: e.target.value })} /></label>
      <label className="wide-field">Tutor notes<textarea rows={3} maxLength={2000} value={form.note} onChange={(e) => setForm({ ...form, note: e.target.value })} placeholder="Strengths, practice areas, or next steps" /></label>
      <div className="form-actions wide-field"><button className="primary-button" disabled={busy || students.length === 0 || courses.length === 0}>{busy ? 'Saving…' : 'Save progress'}</button></div>
    </form></section>
    <section className="page-panel"><div className="roster-toolbar"><div><h2>Progress history</h2><p>{entries.length} records</p></div></div><div className="wide-table"><table><thead><tr><th>STUDENT</th><th>COURSE</th><th>ASSESSMENT</th><th>SCORE</th><th>DATE</th><th>NOTES</th></tr></thead><tbody>{entries.map((entry) => <tr key={entry.id}><td>{entry.student}</td><td>{entry.course}</td><td>{entry.assessment_title}</td><td>{entry.score === null ? '—' : `${entry.score} / ${entry.max_score}`}</td><td>{entry.recorded_at}</td><td className="note-cell">{entry.note || '—'}</td></tr>)}{entries.length === 0 && <tr><td colSpan={6} className="empty-table">No assessment records yet.</td></tr>}</tbody></table></div></section>
  </div>
}

export function AttendancePage() {
  const [date, setDate] = useState(localDateToday)
  const [records, setRecords] = useState<{ enrollment_id: number; student: string; student_code: string; course: string; status: string | null }[]>([])
  const [status, setStatus] = useState<Record<number, string>>({})
  const [error, setError] = useState('')
  const [saved, setSaved] = useState('')
  const [busy, setBusy] = useState(false)
  async function load() {
    try {
      const { data } = await api.get(`/attendance?date=${date}`)
      setRecords(data.data); setStatus(Object.fromEntries(data.data.filter((row: { status: string | null }) => row.status && row.status !== 'pending_confirmation').map((row: { enrollment_id: number; status: string }) => [row.enrollment_id, row.status])))
    } catch { setError('Could not load attendance for this date.') }
  }
  useEffect(() => { void load() }, [date])
  async function submit(event: FormEvent) {
    event.preventDefault(); setBusy(true); setError(''); setSaved('')
    try {
      const marked = records.filter((row) => status[row.enrollment_id] && status[row.enrollment_id] !== row.status).map((row) => ({ enrollment_id: row.enrollment_id, status: status[row.enrollment_id] }))
      if (!marked.length) throw new Error('Choose or change an attendance status before saving.')
      await api.post('/attendance', { date, records: marked })
      setSaved(`Attendance saved for ${marked.length} learner${marked.length === 1 ? '' : 's'}.`); await load()
    } catch (reason) {
      setError((reason as { response?: { data?: { message?: string } } }).response?.data?.message ?? (reason instanceof Error ? reason.message : 'Could not save attendance.'))
    } finally { setBusy(false) }
  }
  return <div className="page-stack">
    <section className="page-title-row"><div><span className="page-overline">CLASSROOM RECORDS</span><h1>Attendance</h1><p>Review student check-ins and confirm each learner’s final attendance status.</p></div><label className="date-control"><CalendarDays size={16} /><input type="date" max={localDateToday()} value={date} onChange={(e) => setDate(e.target.value)} /></label></section>
    {error && <div className="page-error">{error}</div>}{saved && <div className="page-success"><Check size={16} />{saved}</div>}
    <form className="page-panel attendance-entry" onSubmit={submit}><div className="roster-toolbar"><div><h2>Class list</h2><p>{records.length} active enrolments · {date} · Pending check-ins await confirmation</p></div><button className="primary-button" disabled={busy || records.length === 0}>{busy ? 'Saving…' : 'Confirm attendance'}</button></div><div className="wide-table"><table><thead><tr><th>LEARNER</th><th>STUDENT ID</th><th>COURSE</th><th>ATTENDANCE</th></tr></thead><tbody>{records.map((row) => <tr key={row.enrollment_id}><td>{row.student}</td><td>{row.student_code}</td><td>{row.course}</td><td><select className="attendance-select" value={status[row.enrollment_id] ?? ''} onChange={(e) => setStatus((current) => ({ ...current, [row.enrollment_id]: e.target.value }))}><option value="">{row.status === 'pending_confirmation' ? 'Check-in awaiting confirmation' : row.status ? `Confirmed ${row.status}` : 'Choose status'}</option><option value="present">Present</option><option value="late">Late</option><option value="absent">Absent</option><option value="excused">Excused</option></select></td></tr>)}{records.length === 0 && <tr><td colSpan={4} className="empty-table">No active learners are assigned to your courses yet.</td></tr>}</tbody></table></div></form>
  </div>
}

function Metric({ icon, label, value }: { icon: ReactNode; label: string; value: number | string }) {
  return <article className="summary-card tutor-metric"><span className="summary-icon">{icon}</span><span className="summary-label">{label}</span><strong>{value}</strong><small>Current records</small></article>
}

function GraduationCapIcon() { return <GraduationCap size={14} /> }
