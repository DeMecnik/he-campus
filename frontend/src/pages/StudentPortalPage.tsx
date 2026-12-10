import { useEffect, useState, type FormEvent, type ReactNode } from 'react'
import { BookOpen, CalendarCheck, Check, ClipboardList, GraduationCap, Send } from 'lucide-react'
import { api } from '../lib/api'
import './Pages.css'

type PortalData = {
  student: { id: number; name: string; student_code: string }
  enrollments: { enrollment_id: number; course_id: number; course: string; course_code: string; attendance_today: string | null }[]
  assignments: { id: number; title: string; instructions: string; course: string; course_id: number; due_date: string | null; max_score: number; submission: { text: string; submitted_at: string; score: number | null; feedback: string | null } | null }[]
  progress: { id: number; course: string; assessment: string; score: number | null; max_score: number | null; note: string | null; tutor: string; date: string }[]
  progress_count: number
  attendance_count: number
  attendance_history: { course: string; date: string; status: string }[]
}

export function StudentPortalPage({ section }: { section: 'dashboard' | 'attendance' | 'assignments' | 'progress' }) {
  const [portal, setPortal] = useState<PortalData | null>(null)
  const [error, setError] = useState('')
  const [busyEnrollment, setBusyEnrollment] = useState<number | null>(null)
  const [busyAssignment, setBusyAssignment] = useState<number | null>(null)
  const [drafts, setDrafts] = useState<Record<number, string>>({})
  const [saved, setSaved] = useState('')
  async function load() {
    try { const { data } = await api.get<PortalData>('/student/portal'); setPortal(data); setDrafts(Object.fromEntries(data.assignments.map((assignment) => [assignment.id, assignment.submission?.text ?? '']))) }
    catch { setError('Could not load your student portal records. Please contact the centre administrator if this continues.') }
  }
  useEffect(() => { void load() }, [])

  async function checkIn(enrollmentId: number) {
    setBusyEnrollment(enrollmentId); setError(''); setSaved('')
    try { const { data } = await api.post(`/student/attendance/${enrollmentId}`); setSaved(data.message); await load() }
    catch (reason) { setError((reason as { response?: { data?: { message?: string } } }).response?.data?.message ?? 'Could not mark attendance.') }
    finally { setBusyEnrollment(null) }
  }

  async function submitAssignment(event: FormEvent, assignmentId: number) {
    event.preventDefault(); setBusyAssignment(assignmentId); setError(''); setSaved('')
    try { const { data } = await api.post(`/student/assignments/${assignmentId}/submit`, { submission_text: drafts[assignmentId] }); setSaved(data.message); await load() }
    catch (reason) { setError((reason as { response?: { data?: { message?: string; errors?: Record<string, string[]> } } }).response?.data?.message ?? 'Could not submit this assignment.') }
    finally { setBusyAssignment(null) }
  }

  if (!portal && !error) return <div className="app-loading">Loading your learning portal…</div>
  const show = (key: typeof section) => section === 'dashboard' || section === key
  return <div className="page-stack">
    <section className="page-title-row"><div><span className="page-overline">STUDENT PORTAL · {portal?.student.student_code ?? ''}</span><h1>{section === 'dashboard' ? `Welcome, ${portal?.student.name ?? 'learner'}` : section === 'attendance' ? 'My attendance' : section === 'assignments' ? 'My assignments' : 'Performance history'}</h1><p>Stay on top of your classes, attendance, assignments, and learning progress.</p></div><span className="tutor-role-chip"><GraduationCap size={15} />Student</span></section>
    {error && <div className="page-error">{error}<button onClick={() => void load()}>Retry</button></div>}{saved && <div className="page-success"><Check size={15} />{saved}</div>}
    {show('dashboard') && <section className="finance-summary-grid tutor-summary-grid"><PortalMetric icon={<BookOpen size={17} />} label="My courses" value={portal?.enrollments.length ?? 0} /><PortalMetric icon={<ClipboardList size={17} />} label="Assignments" value={portal?.assignments.length ?? 0} /><PortalMetric icon={<CalendarCheck size={17} />} label="Attendance records" value={portal?.attendance_count ?? 0} /><PortalMetric icon={<GraduationCap size={17} />} label="Assessments" value={portal?.progress_count ?? 0} /></section>}
    {show('attendance') && <section className="page-panel"><div className="page-panel-heading"><div><span className="page-overline">DAILY CHECK-IN</span><h2>My courses today</h2><p>Check in for each active course you attend. Your tutor confirms whether you were present, late, absent, or excused.</p></div></div><div className="student-course-grid">{(portal?.enrollments ?? []).map((enrollment) => <article className="student-course-card" key={enrollment.enrollment_id}><span className="course-code-chip">{enrollment.course_code}</span><h3>{enrollment.course}</h3><button className={enrollment.attendance_today ? 'secondary-button' : 'primary-button'} disabled={Boolean(enrollment.attendance_today) || busyEnrollment === enrollment.enrollment_id} onClick={() => void checkIn(enrollment.enrollment_id)}>{busyEnrollment === enrollment.enrollment_id ? 'Sending check-in…' : enrollment.attendance_today === 'pending_confirmation' ? 'Awaiting tutor confirmation' : enrollment.attendance_today ? `Tutor confirmed ${enrollment.attendance_today}` : 'Check in for today'}</button></article>)}{portal?.enrollments.length === 0 && <div className="empty-inline">No active course enrolments are linked to your account.</div>}</div></section>}
    {show('assignments') && <section className="page-panel"><div className="page-panel-heading"><div><span className="page-overline">COURSE WORK</span><h2>Assignments</h2><p>Read instructions, submit your work, and review tutor feedback.</p></div></div><div className="student-assignment-list">{(portal?.assignments ?? []).map((assignment) => <article className="student-assignment-card" key={assignment.id}><div className="assignment-heading"><div><span className="course-code-chip">{assignment.course}</span><h3>{assignment.title}</h3></div><small>{assignment.due_date ? `Due ${assignment.due_date}` : 'No due date'} · out of {assignment.max_score}</small></div><p>{assignment.instructions}</p><form onSubmit={(event) => void submitAssignment(event, assignment.id)}><label>Your response<textarea required minLength={5} maxLength={10000} rows={5} value={drafts[assignment.id] ?? ''} onChange={(event) => setDrafts((current) => ({ ...current, [assignment.id]: event.target.value }))} placeholder="Write your answer or describe your completed work" /></label><div className="assignment-submit-row">{assignment.submission?.score !== null && assignment.submission?.score !== undefined && <span className="assignment-feedback-score">Score: {assignment.submission.score} / {assignment.max_score}</span>}<button className="primary-button" disabled={busyAssignment === assignment.id}>{busyAssignment === assignment.id ? 'Submitting…' : assignment.submission ? 'Update submission' : 'Submit assignment'}<Send size={14} /></button></div></form>{assignment.submission?.feedback && <div className="assignment-feedback"><strong>Tutor feedback</strong><p>{assignment.submission.feedback}</p></div>}</article>)}{portal?.assignments.length === 0 && <div className="empty-inline">No assignments have been posted for your active courses yet.</div>}</div></section>}
    {show('progress') && <section className="page-panel"><div className="roster-toolbar"><div><span className="page-overline">LEARNING HISTORY</span><h2>Assessments and feedback</h2><p>Your tutor's recorded performance history</p></div></div><div className="wide-table"><table><thead><tr><th>COURSE</th><th>ASSESSMENT</th><th>SCORE</th><th>TUTOR</th><th>DATE</th><th>FEEDBACK</th></tr></thead><tbody>{(portal?.progress ?? []).map((entry) => <tr key={entry.id}><td>{entry.course}</td><td>{entry.assessment}</td><td>{entry.score === null ? '—' : `${entry.score} / ${entry.max_score}`}</td><td>{entry.tutor}</td><td>{entry.date}</td><td>{entry.note || '—'}</td></tr>)}{portal?.progress.length === 0 && <tr><td colSpan={6} className="empty-table">No assessments have been recorded yet.</td></tr>}</tbody></table></div></section>}
    {section === 'dashboard' && <section className="page-panel"><div className="roster-toolbar"><div><h2>Recent attendance</h2><p>Latest check-ins across your courses</p></div></div><div className="wide-table"><table><thead><tr><th>COURSE</th><th>DATE</th><th>STATUS</th></tr></thead><tbody>{(portal?.attendance_history ?? []).slice(0, 8).map((record, index) => <tr key={`${record.course}-${record.date}-${index}`}><td>{record.course}</td><td>{record.date}</td><td>{record.status}</td></tr>)}{portal?.attendance_history.length === 0 && <tr><td colSpan={3} className="empty-table">Your attendance history will appear here after check-in.</td></tr>}</tbody></table></div></section>}
  </div>
}

function PortalMetric({ icon, label, value }: { icon: ReactNode; label: string; value: number }) { return <article className="summary-card tutor-metric"><span className="summary-icon">{icon}</span><span className="summary-label">{label}</span><strong>{value}</strong><small>My learning</small></article> }
