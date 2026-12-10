import { useEffect, useState, type FormEvent } from 'react'
import { Check, ClipboardList, Send } from 'lucide-react'
import { api } from '../lib/api'
import { localDateToday } from '../lib/date'
import './Pages.css'

type AssignmentSubmission = { id: number; student_id: number; student: string; student_code: string; text: string; submitted_at: string; score: number | null; feedback: string | null }
type CourseAssignment = { id: number; title: string; instructions: string; course_id: number; course: string; due_date: string | null; max_score: number; created_by: string; submissions: AssignmentSubmission[] }
type AssignmentResponse = { courses: { id: number; name: string }[]; data: CourseAssignment[] }

export function AssignmentsPage() {
  const [result, setResult] = useState<AssignmentResponse | null>(null)
  const [form, setForm] = useState({ course_id: '', title: '', instructions: '', due_date: '', max_score: '100' })
  const [drafts, setDrafts] = useState<Record<number, { score: string; feedback: string }>>({})
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [saved, setSaved] = useState('')
  async function load() {
    try {
      const { data } = await api.get<AssignmentResponse>('/assignments')
      setResult(data)
      setDrafts(Object.fromEntries(data.data.flatMap((assignment) => assignment.submissions.map((submission) => [submission.id, { score: submission.score?.toString() ?? '', feedback: submission.feedback ?? '' }]))))
      if (!form.course_id && data.courses[0]) setForm((current) => ({ ...current, course_id: String(data.courses[0].id) }))
    } catch { setError('Could not load course assignments.') }
  }
  useEffect(() => { void load() }, [])

  async function create(event: FormEvent) {
    event.preventDefault(); setBusy(true); setError(''); setSaved('')
    try {
      await api.post('/assignments', { ...form, course_id: Number(form.course_id), due_date: form.due_date || null, max_score: Number(form.max_score) })
      setSaved('Assignment published. Enrolled students were notified.'); setForm((current) => ({ ...current, title: '', instructions: '', due_date: '' })); await load()
    } catch (reason) { setError((reason as { response?: { data?: { message?: string; errors?: Record<string, string[]> } } }).response?.data?.message ?? 'Could not publish this assignment.') }
    finally { setBusy(false) }
  }

  async function grade(assignment: CourseAssignment, submission: AssignmentSubmission) {
    const draft = drafts[submission.id]
    setBusy(true); setError(''); setSaved('')
    try {
      await api.patch(`/assignments/${assignment.id}/submissions/${submission.id}`, { score: draft.score === '' ? null : Number(draft.score), feedback: draft.feedback })
      setSaved(`Feedback saved for ${submission.student}. It is now part of their performance history.`); await load()
    } catch (reason) { setError((reason as { response?: { data?: { message?: string; errors?: Record<string, string[]> } } }).response?.data?.message ?? 'Could not save this review.') }
    finally { setBusy(false) }
  }

  return <div className="page-stack">
    <section className="page-title-row"><div><span className="page-overline">TEACHING WORKSPACE</span><h1>Assignments</h1><p>Publish course work, review student submissions, and return feedback.</p></div></section>
    {error && <div className="page-error">{error}<button onClick={() => void load()}>Retry</button></div>}{saved && <div className="page-success"><Check size={15} />{saved}</div>}
    <section className="page-panel"><div className="page-panel-heading"><div className="panel-icon green-panel-icon"><ClipboardList size={18} /></div><div><h2>Publish an assignment</h2><p>Only students enrolled in the selected course receive this assignment.</p></div></div><form className="data-form transaction-form" onSubmit={create}>
      <label>Course *<select required value={form.course_id} onChange={(event) => setForm({ ...form, course_id: event.target.value })}><option value="">Choose a course</option>{result?.courses.map((course) => <option key={course.id} value={course.id}>{course.name}</option>)}</select></label>
      <label>Title *<input required maxLength={160} value={form.title} onChange={(event) => setForm({ ...form, title: event.target.value })} placeholder="e.g. Build a responsive landing page" /></label>
      <label>Due date<input type="date" min={localDateToday()} value={form.due_date} onChange={(event) => setForm({ ...form, due_date: event.target.value })} /></label>
      <label>Maximum score *<input type="number" required min="1" step="1" value={form.max_score} onChange={(event) => setForm({ ...form, max_score: event.target.value })} /></label>
      <label className="wide-field">Instructions *<textarea required rows={4} maxLength={6000} value={form.instructions} onChange={(event) => setForm({ ...form, instructions: event.target.value })} placeholder="Explain the task and what students should submit" /></label>
      <div className="form-actions wide-field"><button className="primary-button" disabled={busy || !result?.courses.length}>{busy ? 'Publishing…' : 'Publish assignment'}<Send size={14} /></button></div>
    </form></section>
    <section className="page-panel"><div className="roster-toolbar"><div><span className="page-overline">COURSE WORK</span><h2>Published assignments</h2><p>Review submitted work and record marks and feedback.</p></div></div><div className="assignment-list">{(result?.data ?? []).map((assignment) => <article className="staff-assignment-card" key={assignment.id}><header><div><span className="course-code-chip">{assignment.course}</span><h3>{assignment.title}</h3></div><span className="assignment-due">{assignment.due_date ? `Due ${assignment.due_date}` : 'No due date'} · / {assignment.max_score}</span></header><p>{assignment.instructions}</p><div className="submission-count">{assignment.submissions.length} submission{assignment.submissions.length === 1 ? '' : 's'}</div>{assignment.submissions.map((submission) => <div className="submission-review" key={submission.id}><div className="submission-student"><strong>{submission.student}</strong><small>{submission.student_code} · {new Intl.DateTimeFormat('en-NG', { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(submission.submitted_at))}</small><p>{submission.text}</p></div><div className="submission-grade"><label>Score<input type="number" min="0" max={assignment.max_score} step="0.5" value={drafts[submission.id]?.score ?? ''} onChange={(event) => setDrafts((current) => ({ ...current, [submission.id]: { ...current[submission.id], score: event.target.value } }))} placeholder={`/${assignment.max_score}`} /></label><label>Feedback<textarea rows={2} maxLength={2000} value={drafts[submission.id]?.feedback ?? ''} onChange={(event) => setDrafts((current) => ({ ...current, [submission.id]: { ...current[submission.id], feedback: event.target.value } }))} placeholder="Feedback for the student" /></label><button className="secondary-button" disabled={busy} onClick={() => void grade(assignment, submission)}>Save review</button></div></div>)}{assignment.submissions.length === 0 && <div className="empty-inline">No submissions yet.</div>}</article>)}{result?.data.length === 0 && <div className="empty-inline">No assignments published yet.</div>}</div></section>
  </div>
}
