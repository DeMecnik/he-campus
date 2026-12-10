import { useEffect, useState, type FormEvent } from 'react'
import { ArrowLeft, ArrowRight, Eye, EyeOff, GraduationCap, ShieldCheck } from 'lucide-react'
import { useAuth } from '../auth/AuthProvider'
import { api } from '../lib/api'
import './Pages.css'

type RoleOption = { id: number; name: string }

export function AuthPage({ initialMode = 'login', onNavigate }: { initialMode?: 'login' | 'signup'; onNavigate: (path: string) => void }) {
  const { login, register } = useAuth()
  const [mode, setMode] = useState<'login' | 'signup'>(initialMode)
  const [roles, setRoles] = useState<RoleOption[]>([])
  const [role, setRole] = useState('Web Development Tutor')
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [confirmation, setConfirmation] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')

  function switchMode(next: 'login' | 'signup') {
    setMode(next); setError(''); setNotice('')
    onNavigate(next === 'login' ? '/sign-in' : '/sign-up')
  }

  useEffect(() => {
    api.get<RoleOption[]>('/auth/roles').then(({ data }) => setRoles(data)).catch(() => setError('Could not load account types. Is the Laravel API running?'))
  }, [])

  async function submit(event: FormEvent) {
    event.preventDefault()
    setBusy(true)
    setError('')
    setNotice('')
    try {
      if (mode === 'login') {
        await login(email, password)
      } else {
        if (password !== confirmation) throw new Error('Passwords do not match.')
        const result = await register({ name, email, password, password_confirmation: confirmation, role })
        if (result.pending_approval) setNotice(result.message)
      }
    } catch (reason) {
      const responseMessage = (reason as { response?: { data?: { message?: string; errors?: Record<string, string[]> } } }).response?.data
      const validationMessage = responseMessage?.errors ? Object.values(responseMessage.errors)[0]?.[0] : undefined
      setError(responseMessage?.message ?? validationMessage ?? (reason instanceof Error ? reason.message : 'Unable to complete your request.'))
    } finally {
      setBusy(false)
    }
  }

  return <div className="auth-screen">
    <aside className="auth-story">
      <div className="auth-brand"><span className="brand-mark auth-mark logo-mark"><img src="/hope-empire-logo.png" alt="HOPE EMPIRE INTL logo" /></span><span><strong>HE Campus</strong><small>HOPE EMPIRE INTL</small></span></div>
      <div className="auth-story-copy">
        <span className="auth-overline">LEARN · GROW · ACHIEVE</span>
        <h1>Build skills.<br /><em>Build futures.</em></h1>
        <p>A shared home for the people, progress, and possibilities at HOPE EMPIRE INTL.</p>
      </div>
      <div className="auth-story-foot"><GraduationCap size={18} /><span>One learning community. A thousand new possibilities.</span></div>
      <button className="auth-back-link" onClick={() => onNavigate('/')}><ArrowLeft size={14} /> Back to HOPE EMPIRE INTL</button>
      <span className="auth-decoration auth-decoration-one" /><span className="auth-decoration auth-decoration-two" />
    </aside>
    <main className="auth-main">
      <div className="auth-form-wrap">
        <div className="auth-mobile-brand"><div className="brand-mark logo-mark"><img src="/hope-empire-logo.png" alt="HOPE EMPIRE INTL logo" /></div><strong>HE Campus</strong></div>
        <div className="auth-heading"><span className="auth-icon"><ShieldCheck size={19} /></span><span className="auth-overline">HE CAMPUS PORTAL</span>
          <h2>{mode === 'login' ? 'Welcome back' : role === 'Student' ? 'Request student portal access' : 'Create your staff account'}</h2>
          <p>{mode === 'login' ? 'Sign in to continue to your workspace.' : role === 'Student' ? 'Use the same name and email on your centre student registration. Admin approval is required.' : 'Join the HOPE EMPIRE INTL learning team.'}</p>
        </div>
        {notice && <div className="form-notice"><ShieldCheck size={17} /><span>{notice}</span></div>}
        {error && <div className="form-error" role="alert">{error}</div>}
        {!notice && <form className="auth-form" onSubmit={submit}>
          {mode === 'signup' && <>
            <label>Full name<input required autoComplete="name" value={name} onChange={(e) => setName(e.target.value)} placeholder="Your name" /></label>
            <label>Account type<select required value={role} onChange={(e) => setRole(e.target.value)}>{roles.map((item) => <option key={item.id} value={item.name}>{item.name === 'administrator' ? 'Administrator (approval required)' : item.name === 'Student' ? 'Student (approval required)' : item.name}</option>)}</select></label>
            {role === 'Student' && <div className="student-signup-note">Your full name and email are checked against the admin’s Student Register. An administrator must approve access before you can sign in.</div>}
          </>}
          <label>Email address<input type="email" required autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@hopeempire.edu" /></label>
          <label>Password<span className="password-input"><input type={showPassword ? 'text' : 'password'} required minLength={10} autoComplete={mode === 'login' ? 'current-password' : 'new-password'} value={password} onChange={(e) => setPassword(e.target.value)} placeholder={mode === 'login' ? 'Enter your password' : 'At least 10 characters'} /><button type="button" onClick={() => setShowPassword((value) => !value)} aria-label={showPassword ? 'Hide password' : 'Show password'}>{showPassword ? <EyeOff size={16} /> : <Eye size={16} />}</button></span></label>
          {mode === 'signup' && <label>Confirm password<input type="password" required minLength={10} autoComplete="new-password" value={confirmation} onChange={(e) => setConfirmation(e.target.value)} placeholder="Enter your password again" /></label>}
          {mode === 'login' && <div className="auth-helper"><span><i /> Secure staff access</span><small>Password recovery will be added later</small></div>}
          <button className="auth-submit" type="submit" disabled={busy}>{busy ? 'Please wait…' : mode === 'login' ? 'Sign in' : 'Create account'}{!busy && <ArrowRight size={16} />}</button>
        </form>}
        <div className="auth-switch">{mode === 'login' ? <>New to the centre? <button onClick={() => switchMode('signup')}>Create an account</button></> : <>Already registered? <button onClick={() => switchMode('login')}>Sign in</button></>}</div>
        <button className="auth-return-link" onClick={() => onNavigate('/')}><ArrowLeft size={13} /> Return to HOPE EMPIRE INTL website</button>
        <div className="auth-security"><ShieldCheck size={14} /><span>Accounts and centre records are protected by role-based access.</span></div>
      </div>
    </main>
  </div>
}
