import { useEffect, useState, type ChangeEvent, type FormEvent } from 'react'
import { Bell, Check, ImagePlus, Moon, Sun, UserRound } from 'lucide-react'
import { useAuth, type StaffUser } from '../auth/AuthProvider'
import { api } from '../lib/api'
import './Pages.css'

const notificationOptions = [
  ['new_intakes', 'New student intakes', 'Centre-wide notifications when a student registers.'],
  ['course_updates', 'My course updates', 'New learners and updates for courses you teach.'],
  ['attendance', 'Attendance updates', 'Student check-ins and tutor attendance records.'],
  ['progress', 'Progress and feedback', 'Assessment results and performance feedback.'],
  ['assignments', 'Assignments', 'New assignments, submissions, and review updates.'],
  ['payments', 'Payments', 'Course payments and finance activity.'],
  ['finance_updates', 'Income and expenses', 'New income and expense entries recorded by staff.'],
  ['account_requests', 'Access requests', 'Student and administrator approval requests.'],
] as const

export function SettingsPage() {
  const { user, updateUser } = useAuth()
  const [name, setName] = useState(user?.name ?? '')
  const [theme, setThemeState] = useState<'light' | 'dark'>(() => (document.documentElement.dataset.theme === 'dark' ? 'dark' : user?.preferences?.theme ?? 'light'))
  const [avatar, setAvatar] = useState<string | null>(user?.avatar_data ?? null)
  const [notifications, setNotifications] = useState<Record<string, boolean>>(() => Object.fromEntries(notificationOptions.map(([key]) => [key, true])))
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [saved, setSaved] = useState(false)
  const userId = user?.id

  useEffect(() => {
    if (!user) return
    setName(user.name)
    setAvatar(user.avatar_data ?? null)
    setNotifications((current) => ({ ...current, ...(user.preferences?.notifications ?? {}) }))
  }, [userId])

  useEffect(() => {
    document.documentElement.dataset.theme = theme
    document.documentElement.style.colorScheme = theme
  }, [theme])

  async function setTheme(next: 'light' | 'dark') {
    setError('')
    setThemeState(next)
    document.documentElement.dataset.theme = next
    document.documentElement.style.colorScheme = next
    if (!user) return
    localStorage.setItem(`hecampus_theme_${user.id}`, next)
    localStorage.setItem('hecampus_last_theme', next)
    try {
      const { data } = await api.patch<{ data: StaffUser }>('/settings/theme', { theme: next })
      updateUser(data.data)
    } catch {
      setError('The display changed for now, but we could not save your theme preference. Check your connection and save settings to retry.')
    }
  }

  function chooseAvatar(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0]
    if (!file) return
    if (!['image/png', 'image/jpeg', 'image/webp'].includes(file.type) || file.size > 1_200_000) {
      setError('Choose a PNG, JPG, or WebP image under 1.2 MB.')
      event.target.value = ''
      return
    }
    const reader = new FileReader()
    reader.onload = () => {
      const image = typeof reader.result === 'string' ? reader.result : null
      setAvatar(image)
      if (user) updateUser({ ...user, avatar_data: image })
      setError('')
    }
    reader.readAsDataURL(file)
  }

  async function save(event: FormEvent) {
    event.preventDefault(); setBusy(true); setError(''); setSaved(false)
    try {
      const { data } = await api.patch<{ data: StaffUser }>('/settings', {
        name, theme, avatar_data: avatar,
        notifications: Object.fromEntries(notificationOptions.map(([key]) => [key, notifications[key] !== false])),
      })
      updateUser(data.data)
      setSaved(true)
    } catch (reason) {
      const response = (reason as { response?: { data?: { message?: string; errors?: Record<string, string[]> } } }).response?.data
      setError(response?.message ?? (response?.errors ? Object.values(response.errors)[0]?.[0] : undefined) ?? 'Could not save your settings.')
    } finally { setBusy(false) }
  }

  return <div className="page-stack">
    <section className="page-title-row"><div><span className="page-overline">YOUR WORKSPACE</span><h1>Settings</h1><p>Personalise your profile, display, and notification preferences.</p></div></section>
    {error && <div className="page-error">{error}</div>}{saved && <div className="page-success"><Check size={16} />Your settings were saved.</div>}
    <form className="page-stack" onSubmit={save}>
      <section className="page-panel"><div className="page-panel-heading"><div className="panel-icon green-panel-icon"><UserRound size={18} /></div><div><h2>Profile</h2><p>Your photo and name appear in your HE Campus workspace.</p></div></div>
        <div className="profile-settings-row"><div className="settings-avatar">{avatar ? <img src={avatar} alt="Profile preview" /> : <span>{initials(user?.name ?? 'HE')}</span>}</div><div className="profile-upload"><strong>{user?.email}</strong><label className="secondary-button avatar-upload"><ImagePlus size={15} />Change profile picture<input type="file" accept="image/png,image/jpeg,image/webp" onChange={chooseAvatar} /></label><small>PNG, JPG, or WebP. Maximum file size: 1.2 MB.</small></div></div>
        <label className="settings-name-field">Display name<input required maxLength={120} readOnly={user?.roles.includes('Student')} value={name} onChange={(event) => setName(event.target.value)} />{user?.roles.includes('Student') && <small>Your name is managed from the centre Student Register.</small>}</label>
      </section>
      <section className="page-panel"><div className="page-panel-heading"><div className="panel-icon green-panel-icon">{theme === 'light' ? <Sun size={18} /> : <Moon size={18} />}</div><div><h2>Appearance</h2><p>Choose the display that works best for you.</p></div></div>
        <div className="theme-options"><button type="button" className={`theme-choice ${theme === 'light' ? 'selected' : ''}`} onClick={() => setTheme('light')}><Sun size={18} /><span><strong>Light mode</strong><small>Bright and clear</small></span>{theme === 'light' && <Check size={16} />}</button><button type="button" className={`theme-choice ${theme === 'dark' ? 'selected' : ''}`} onClick={() => setTheme('dark')}><Moon size={18} /><span><strong>Dark mode</strong><small>Low-light workspace</small></span>{theme === 'dark' && <Check size={16} />}</button></div>
      </section>
      <section className="page-panel"><div className="page-panel-heading"><div className="panel-icon amber-panel-icon"><Bell size={18} /></div><div><h2>Notification settings</h2><p>Choose which in-app alerts appear in your notification menu.</p></div></div>
        <div className="notification-settings">{notificationOptions.map(([key, label, description]) => <label className="notification-setting" key={key}><span><strong>{label}</strong><small>{description}</small></span><input type="checkbox" checked={notifications[key] !== false} onChange={(event) => setNotifications((current) => ({ ...current, [key]: event.target.checked }))} /></label>)}</div>
      </section>
      <div className="settings-save-row"><button className="primary-button" disabled={busy}>{busy ? 'Saving…' : 'Save settings'}</button></div>
    </form>
  </div>
}

function initials(name: string) { return name.split(' ').slice(0, 2).map((part) => part[0] ?? '').join('').toUpperCase() }
