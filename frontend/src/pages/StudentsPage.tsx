import { useEffect, useState, type FormEvent } from 'react'
import { Plus, Search, UserRoundPlus } from 'lucide-react'
import { api } from '../lib/api'
import { localDateToday } from '../lib/date'
import './Pages.css'

type Course = { id: number; code: string; name: string; fee: number; duration_weeks: number }
type Student = { id: number; student_code: string; name: string; email: string | null; phone: string; age: number | null; course: string; status: string; registered_at: string }
const money = new Intl.NumberFormat('en-NG', { style: 'currency', currency: 'NGN', maximumFractionDigits: 0 })

export function StudentsPage({ canRegister }: { canRegister: boolean }) {
  const [students, setStudents] = useState<Student[]>([])
  const [courses, setCourses] = useState<Course[]>([])
  const [search, setSearch] = useState('')
  const [page, setPage] = useState(1)
  const [lastPage, setLastPage] = useState(1)
  const [total, setTotal] = useState(0)
  const [showForm, setShowForm] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [form, setForm] = useState({ name: '', email: '', phone: '', date_of_birth: '', gender: '', address: '', guardian_name: '', guardian_phone: '', course_id: '', amount_paid: '', payment_method: 'cash' })

  async function load(nextPage = page) {
    try {
      const query = new URLSearchParams({ page: String(nextPage) })
      if (search) query.set('search', search)
      const params = `?${query.toString()}`
      const [{ data: studentResponse }, { data: courseResponse }] = await Promise.all([api.get(`/students${params}`), api.get('/courses')])
      setStudents(studentResponse.data)
      setPage(studentResponse.current_page); setLastPage(studentResponse.last_page); setTotal(studentResponse.total)
      setCourses(courseResponse.data)
    } catch { setError('Could not load student records. Please retry.') }
  }
  useEffect(() => { void load(1) }, [search])

  function update(key: keyof typeof form, value: string) { setForm((current) => ({ ...current, [key]: value })) }
  async function submit(event: FormEvent) {
    event.preventDefault(); setBusy(true); setError('')
    try {
      await api.post('/students', { ...form, course_id: Number(form.course_id), amount_paid: Number(form.amount_paid || 0) })
      setForm({ name: '', email: '', phone: '', date_of_birth: '', gender: '', address: '', guardian_name: '', guardian_phone: '', course_id: '', amount_paid: '', payment_method: 'cash' })
      setShowForm(false); await load(1)
    } catch (reason) {
      const data = (reason as { response?: { data?: { message?: string; errors?: Record<string, string[]> } } }).response?.data
      setError(data?.message ?? (data?.errors ? Object.values(data.errors)[0]?.[0] : undefined) ?? 'Could not register the student.')
    } finally { setBusy(false) }
  }

  return <div className="page-stack">
    <section className="page-title-row"><div><span className="page-overline">LEARNER RECORDS</span><h1>Students</h1><p>Student profiles and course enrolments in one place.</p></div>{canRegister && <button className="primary-button" onClick={() => setShowForm((value) => !value)}><Plus size={16} /> Register student</button>}</section>
    {error && <div className="page-error">{error}<button onClick={() => void load()}>Retry</button></div>}
    {showForm && canRegister && <section className="page-panel registration-panel"><div className="page-panel-heading"><div className="panel-icon green-panel-icon"><UserRoundPlus size={18} /></div><div><h2>Student registration</h2><p>Capture learner details and enrol them in a course.</p></div></div>
      <form className="data-form student-form" onSubmit={submit}>
        <label>Full name *<input required value={form.name} onChange={(e) => update('name', e.target.value)} placeholder="Student’s full name" /></label>
        <label>Email address<input type="email" value={form.email} onChange={(e) => update('email', e.target.value)} placeholder="student@example.com" /></label>
        <label>Phone number *<input required value={form.phone} onChange={(e) => update('phone', e.target.value)} placeholder="080…" /></label>
        <label>Date of birth *<input type="date" required max={localDateToday()} value={form.date_of_birth} onChange={(e) => update('date_of_birth', e.target.value)} /></label>
        <label>Gender<select value={form.gender} onChange={(e) => update('gender', e.target.value)}><option value="">Prefer not to say</option><option value="female">Female</option><option value="male">Male</option><option value="prefer_not_to_say">Prefer not to say</option></select></label>
        <label>Course *<select required value={form.course_id} onChange={(e) => update('course_id', e.target.value)}><option value="">Choose a course</option>{courses.map((course) => <option key={course.id} value={course.id}>{course.name} · {money.format(course.fee)}</option>)}</select></label>
        <label className="wide-field">Home address<textarea rows={2} value={form.address} onChange={(e) => update('address', e.target.value)} placeholder="Street, area, city" /></label>
        <label>Guardian name (if applicable)<input value={form.guardian_name} onChange={(e) => update('guardian_name', e.target.value)} /></label>
        <label>Guardian phone<input value={form.guardian_phone} onChange={(e) => update('guardian_phone', e.target.value)} /></label>
        <div className="student-form-divider"><span>Initial payment (optional)</span></div>
        <label>Amount paid (₦)<input type="number" min="0" step="100" value={form.amount_paid} onChange={(e) => update('amount_paid', e.target.value)} placeholder="0" /></label>
        <label>Payment method<select value={form.payment_method} onChange={(e) => update('payment_method', e.target.value)}><option value="cash">Cash</option><option value="transfer">Bank transfer</option><option value="pos">POS</option><option value="other">Other</option></select></label>
        <div className="form-actions wide-field"><button type="button" className="secondary-button" onClick={() => setShowForm(false)}>Cancel</button><button className="primary-button" disabled={busy}>{busy ? 'Saving…' : 'Register student'}</button></div>
      </form>
    </section>}
    <section className="page-panel roster-panel"><div className="roster-toolbar"><div><h2>Student directory</h2><p>{total} student{total === 1 ? '' : 's'} · page {page} of {lastPage}</p></div><label className="directory-search"><Search size={16} /><input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search name, ID or email" /></label></div>
      <div className="wide-table"><table><thead><tr><th>STUDENT</th><th>ID</th><th>AGE</th><th>COURSE</th><th>PHONE</th><th>REGISTERED</th><th>STATUS</th></tr></thead><tbody>
        {students.map((student) => <tr key={student.id}><td><strong className="directory-name">{student.name}</strong><small className="directory-email">{student.email || '—'}</small></td><td>{student.student_code}</td><td>{student.age ?? '—'}</td><td>{student.course || 'Not enrolled'}</td><td>{student.phone}</td><td>{student.registered_at ? new Intl.DateTimeFormat('en-NG', { day: 'numeric', month: 'short', year: 'numeric' }).format(new Date(`${student.registered_at}T00:00:00`)) : '—'}</td><td><span className={`status-pill ${student.status === 'active' ? 'status-active' : 'status-completed'}`}><i />{student.status}</span></td></tr>)}
        {students.length === 0 && <tr><td className="empty-table" colSpan={7}>{search ? 'No students match that search.' : 'No students have been registered yet. Student records will appear here after registration.'}</td></tr>}
      </tbody></table></div>
      {lastPage > 1 && <div className="pagination-row"><button className="secondary-button" disabled={page <= 1} onClick={() => void load(page - 1)}>Previous</button><span>Page {page} of {lastPage}</span><button className="secondary-button" disabled={page >= lastPage} onClick={() => void load(page + 1)}>Next</button></div>}
    </section>
  </div>
}
