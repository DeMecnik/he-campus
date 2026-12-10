import { useEffect, useState } from 'react'
import { Check, GraduationCap, ShieldCheck, Users } from 'lucide-react'
import { api } from '../lib/api'
import './Pages.css'

type Role = { id: number; name: string }
type Course = { id: number; name: string }
type Staff = { id: number; name: string; email: string; roles: string[]; courses: Course[]; account_status: string; requested_admin: boolean; requested_student: boolean; created_at: string }
type StaffResponse = { data: Staff[]; roles: Role[]; administrator_count: number; pending_admin_count: number; administrator_slots_used: number; administrator_limit: number }

export function StaffPage() {
  const [result, setResult] = useState<StaffResponse | null>(null)
  const [courses, setCourses] = useState<Course[]>([])
  const [drafts, setDrafts] = useState<Record<number, { roles: number[]; courses: number[] }>>({})
  const [message, setMessage] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState<number | null>(null)

  async function load() {
    try {
      const [{ data: staffData }, { data: courseData }] = await Promise.all([api.get<StaffResponse>('/staff'), api.get('/courses')])
      setResult(staffData); setCourses(courseData.data)
      setDrafts(Object.fromEntries(staffData.data.map((member) => [member.id, {
        roles: staffData.roles.filter((role) => member.roles.includes(role.name)).map((role) => role.id),
        courses: member.courses.map((course) => course.id),
      }])))
    } catch { setError('Could not load staff records.') }
  }
  useEffect(() => { void load() }, [])

  async function save(member: Staff) {
    setBusy(member.id); setMessage(''); setError('')
    try {
      const draft = drafts[member.id]
      await api.patch(`/staff/${member.id}/roles`, { role_ids: draft.roles, course_ids: draft.courses })
      setMessage(`Access updated for ${member.name}.`); await load()
    } catch (reason) {
      const data = (reason as { response?: { data?: { message?: string; errors?: Record<string, string[]> } } }).response?.data
      setError(data?.message ?? (data?.errors ? Object.values(data.errors)[0]?.[0] : undefined) ?? 'Could not update this staff account.')
    } finally { setBusy(null) }
  }

  async function approve(member: Staff) {
    setBusy(member.id); setMessage(''); setError('')
    try { await api.post(`/staff/${member.id}/approve-admin`); setMessage(`Administrator access approved for ${member.name}.`); await load() }
    catch (reason) { setError((reason as { response?: { data?: { message?: string } } }).response?.data?.message ?? 'Could not approve this request.') }
    finally { setBusy(null) }
  }

  async function approveStudent(member: Staff, approved: boolean) {
    setBusy(member.id); setMessage(''); setError('')
    try {
      await api.post(`/staff/${member.id}/${approved ? 'approve-student' : 'reject-student'}`)
      setMessage(approved ? `Student portal access approved for ${member.name}.` : `Student portal request declined for ${member.name}.`)
      await load()
    } catch (reason) { setError((reason as { response?: { data?: { message?: string } } }).response?.data?.message ?? 'Could not update this student request.') }
    finally { setBusy(null) }
  }

  return <div className="page-stack">
    <section className="page-title-row"><div><span className="page-overline">PEOPLE &amp; ACCESS</span><h1>Staff &amp; roles</h1><p>Manage staff access and assign tutors to the courses they teach.</p></div><div className="admin-cap"><ShieldCheck size={17} /><strong>{result?.administrator_slots_used ?? 0} / 2</strong><span>admin slots used</span></div></section>
    {message && <div className="page-success"><Check size={16} />{message}</div>}{error && <div className="page-error">{error}<button onClick={() => void load()}>Retry</button></div>}
    {result?.data.length === 0 && <section className="page-panel empty-state"><div className="empty-state-icon"><Users size={23} /></div><h2>No staff accounts yet</h2><p>Staff can create an account from the sign-in page. Their chosen role will appear here.</p></section>}
    <div className="staff-list">{result?.data.map((member) => <article className="page-panel staff-card" key={member.id}>
      <div className="staff-card-head"><span className="staff-avatar">{member.name.split(' ').slice(0, 2).map((word) => word[0]).join('').toUpperCase()}</span><div className="staff-identity"><strong>{member.name}</strong><span>{member.email}</span></div><span className={`staff-state ${member.account_status === 'active' ? 'state-active' : 'state-pending'}`}><i />{member.account_status}</span></div>
      {member.requested_admin && <div className="admin-request"><ShieldCheck size={16} /><span><strong>Administrator access requested</strong><small>Requires approval from an existing administrator.</small></span><button className="primary-button compact-button" disabled={busy === member.id || (result?.administrator_count ?? 2) >= (result?.administrator_limit ?? 2)} onClick={() => void approve(member)}>{busy === member.id ? 'Saving…' : 'Approve'}</button></div>}
      {member.requested_student && <div className="admin-request"><GraduationCap size={16} /><span><strong>Student portal access requested</strong><small>Identity matched against the registered student name and email.</small></span><button className="primary-button compact-button" disabled={busy === member.id} onClick={() => void approveStudent(member, true)}>{busy === member.id ? 'Saving…' : 'Approve student'}</button><button className="secondary-button compact-button" disabled={busy === member.id} onClick={() => void approveStudent(member, false)}>Decline</button></div>}
      <div className="staff-permissions">
        <label>Assigned roles<select multiple disabled={member.account_status !== 'active'} value={(drafts[member.id]?.roles ?? []).map(String)} onChange={(event) => setDrafts((current) => ({ ...current, [member.id]: { ...current[member.id], roles: Array.from(event.currentTarget.selectedOptions).map((option) => Number(option.value)) } }))}>{result?.roles.map((role) => <option value={role.id} key={role.id}>{role.name === 'administrator' ? 'Administrator' : role.name}</option>)}</select><small>Hold Ctrl (Windows) or Command (Mac) to select multiple roles.</small></label>
        <label>Assigned courses<select multiple disabled={member.account_status !== 'active'} value={(drafts[member.id]?.courses ?? []).map(String)} onChange={(event) => setDrafts((current) => ({ ...current, [member.id]: { ...current[member.id], courses: Array.from(event.currentTarget.selectedOptions).map((option) => Number(option.value)) } }))}>{courses.map((course) => <option value={course.id} key={course.id}>{course.name}</option>)}</select><small>Tutors only see learners in their assigned courses.</small></label>
      </div>
      <div className="staff-card-foot"><span>Joined {member.created_at || '—'}</span><button className="secondary-button" disabled={busy === member.id || member.account_status !== 'active'} onClick={() => void save(member)}>{busy === member.id ? 'Saving…' : 'Save access'}</button></div>
    </article>)}</div>
  </div>
}
