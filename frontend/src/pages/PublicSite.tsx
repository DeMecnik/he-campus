import { useState, type FormEvent } from 'react'
import { ArrowRight, ArrowUpRight, BookOpen, CheckCircle2, Code2, Database, GraduationCap, Laptop, Mail, Palette, Send, ShieldCheck, Users, Wrench } from 'lucide-react'
import { api } from '../lib/api'
import './PublicSite.css'

type PublicSiteProps = { page: 'home' | 'about' | 'contact'; onNavigate: (path: string) => void }
const tracks = [
  { icon: Laptop, title: 'Computer fundamentals', text: 'Build confident everyday computer skills, from file management to office tools.' },
  { icon: Code2, title: 'Web development', text: 'Learn how to design and build responsive websites and useful web applications.' },
  { icon: ShieldCheck, title: 'Cybersecurity', text: 'Understand digital safety, security fundamentals, and responsible online practice.' },
  { icon: Palette, title: 'Graphic design', text: 'Turn ideas into clear visual communication with modern design tools.' },
  { icon: Database, title: 'Data analytics', text: 'Work with data, spreadsheets, visual reports, and practical insights.' },
  { icon: Wrench, title: 'Hardware and networking', text: 'Explore computer components, troubleshooting, and network essentials.' },
]

export function PublicSite({ page, onNavigate }: PublicSiteProps) {
  const [form, setForm] = useState({ name: '', email: '', topic: 'Course information', message: '' })
  const [busy, setBusy] = useState(false)
  const [notice, setNotice] = useState('')
  const [error, setError] = useState('')

  async function submitContact(event: FormEvent) {
    event.preventDefault(); setBusy(true); setError(''); setNotice('')
    try {
      const { data } = await api.post('/contact', form)
      setNotice(data.message)
      setForm({ name: '', email: '', topic: 'Course information', message: '' })
    } catch (reason) {
      const response = (reason as { response?: { data?: { message?: string; errors?: Record<string, string[]> } } }).response?.data
      setError(response?.message ?? (response?.errors ? Object.values(response.errors)[0]?.[0] : undefined) ?? 'We could not send your message. Please try again.')
    } finally { setBusy(false) }
  }

  return <div className="public-site">
    <header className="public-header"><button className="public-brand" onClick={() => onNavigate('/')} aria-label="HOPE EMPIRE INTL home"><span className="public-mark logo-image"><img src="/hope-empire-logo.png" alt="" /></span><span><strong>HOPE EMPIRE INTL</strong><small>Digital skills. Brighter futures.</small></span></button>
      <nav aria-label="Public navigation"><button onClick={() => onNavigate('/')}>Home</button><button onClick={() => onNavigate('/about')}>About</button><button onClick={() => onNavigate('/#courses')}>Courses</button><button onClick={() => onNavigate('/contact')}>Contact</button></nav>
      <div className="public-auth-links"><button className="public-signin" onClick={() => onNavigate('/sign-in')}>Sign in</button><button className="public-signup" onClick={() => onNavigate('/sign-up')}>Get started <ArrowRight size={15} /></button></div>
    </header>

    {page === 'home' && <>
      <main>
        <section className="public-hero"><div className="public-hero-copy"><span className="public-eyebrow"><i /> LEARN · GROW · ACHIEVE</span><h1>Digital skills for a <em>brighter future.</em></h1><p>Practical ICT training that helps learners build confidence, create new opportunities, and thrive in a digital world.</p><div className="public-hero-actions"><button className="public-primary" onClick={() => onNavigate('/sign-up')}>Explore enrolment <ArrowRight size={16} /></button><button className="public-text-link" onClick={() => onNavigate('/about')}>Discover our centre <ArrowUpRight size={15} /></button></div><div className="public-proof"><div className="proof-icon"><Users size={17} /></div><span><strong>A learning community built around you</strong><small>Guidance from registration through progress.</small></span></div></div>
          <div className="hero-art" aria-label="Illustration of a digital skills learning workspace"><div className="art-glow" /><div className="art-orbit orbit-one" /><div className="art-orbit orbit-two" /><div className="art-screen"><div className="screen-top"><span /><span /><span /><small>HE CAMPUS · LEARNING SPACE</small></div><div className="screen-content"><div className="screen-sidebar"><i /><i /><i /><i /></div><div className="screen-main"><span className="screen-label">YOUR NEXT SKILL</span><strong>Make ideas<br />work online.</strong><div className="screen-code"><i>&lt;/&gt;</i><span><b>function</b> createFuture() {`{`}<br />&nbsp; learn(); build(); grow();<br />{`}`}</span></div><div className="screen-progress"><i /></div><small>Learning path · 68% complete</small></div></div></div><div className="art-float float-course"><span><Code2 size={16} /></span><div><strong>Web development</strong><small>Build your first website</small></div><CheckCircle2 size={17} /></div><div className="art-float float-stat"><GraduationCap size={17} /><span><strong>Skills for real life</strong><small>Learn by doing</small></span></div><div className="art-spark spark-one">✦</div><div className="art-spark spark-two">✳</div></div>
        </section>

        <section className="public-trust"><span>Learn at your pace</span><i /><span>Practice real skills</span><i /><span>Grow with support</span><i /><span>Prepare for what’s next</span></section>

        <section className="public-section public-courses" id="courses"><div className="public-section-heading"><span className="public-eyebrow">EXPLORE YOUR POSSIBILITIES</span><h2>Skills that move you forward</h2><p>Choose a practical learning path and start building skills you can use.</p></div><div className="track-grid">{tracks.map(({ icon: Icon, title, text }, index) => <article className="track-card" key={title}><span className={`track-icon track-${index}`}><Icon size={19} /></span><h3>{title}</h3><p>{text}</p><button onClick={() => onNavigate('/sign-up')}>Learn about enrolment <ArrowUpRight size={14} /></button></article>)}</div></section>

        <section className="public-journey"><div><span className="public-eyebrow">YOUR LEARNING JOURNEY</span><h2>From first step<br />to new possibilities.</h2><p>Get started with the right course, learn through guided practice, and track your progress as your confidence grows.</p><button className="public-light-button" onClick={() => onNavigate('/sign-up')}>Start your journey <ArrowRight size={15} /></button></div><div className="journey-steps"><article><span>01</span><div><strong>Choose a course</strong><small>Find the digital skills that match your goals.</small></div><BookOpen size={20} /></article><article><span>02</span><div><strong>Learn by doing</strong><small>Build knowledge through practical lessons.</small></div><Laptop size={20} /></article><article><span>03</span><div><strong>See your progress</strong><small>Celebrate each skill and milestone.</small></div><CheckCircle2 size={20} /></article></div></section>
      </main>
      <PublicFooter onNavigate={onNavigate} />
    </>}

    {page === 'about' && <><main className="public-inner-page"><section className="inner-hero"><span className="public-eyebrow">ABOUT THE CENTRE</span><h1>Helping people feel at home in a <em>digital world.</em></h1><p>HOPE EMPIRE INTL is an ICT learning centre focused on useful skills, practical experience, and the confidence to keep growing.</p><button className="public-primary" onClick={() => onNavigate('/sign-up')}>Join our learning community <ArrowRight size={15} /></button></section><section className="about-values"><article><span><GraduationCap /></span><h2>Learning with purpose</h2><p>We make digital learning approachable and connect lessons to real tasks learners can put into practice.</p></article><article><span><Users /></span><h2>Support at every step</h2><p>Our tutors guide learners from their first course choices to attendance, assignments, and progress.</p></article><article><span><ShieldCheck /></span><h2>Confidence to grow</h2><p>We encourage curiosity, responsible technology use, and the confidence to take on new challenges.</p></article></section><section className="about-callout"><div><span className="public-eyebrow">A PLACE TO BEGIN</span><h2>There’s a skill here for your next step.</h2></div><button className="public-primary" onClick={() => onNavigate('/#courses')}>Explore learning paths <ArrowRight size={15} /></button></section></main><PublicFooter onNavigate={onNavigate} /></>}

    {page === 'contact' && <><main className="public-inner-page contact-layout"><section className="contact-intro"><span className="public-eyebrow">GET IN TOUCH</span><h1>Let’s talk about <em>what you want to learn.</em></h1><p>Ask us about courses, enrolment, fees, or student support. The centre team will follow up with you.</p><div className="contact-note"><span><Mail size={18} /></span><div><strong>Send an enquiry</strong><small>Your message goes directly to the HOPE EMPIRE INTL administrators.</small></div></div><div className="contact-note"><span><GraduationCap size={18} /></span><div><strong>Ready to start?</strong><small>Create an account to request access to the right learning space.</small></div></div></section><form className="public-contact-form" onSubmit={submitContact}><h2>Send us a message</h2><p>We’ll get back to you about your enquiry.</p>{error && <div className="public-form-error" role="alert">{error}</div>}{notice && <div className="public-form-success" role="status"><CheckCircle2 size={17} />{notice}</div>}<label>Your name<input required maxLength={120} value={form.name} onChange={(event) => setForm({ ...form, name: event.target.value })} /></label><label>Email address<input required type="email" maxLength={190} value={form.email} onChange={(event) => setForm({ ...form, email: event.target.value })} /></label><label>What can we help with?<select value={form.topic} onChange={(event) => setForm({ ...form, topic: event.target.value })}><option>Course information</option><option>Fees and enrolment</option><option>Student support</option><option>Other</option></select></label><label>Message<textarea required minLength={10} maxLength={2000} rows={5} value={form.message} onChange={(event) => setForm({ ...form, message: event.target.value })} placeholder="Tell us a little about what you need." /></label><button className="public-primary" disabled={busy}>{busy ? 'Sending…' : 'Send enquiry'} <Send size={15} /></button><small className="contact-privacy">Your details are shared with centre administrators so they can respond to your enquiry.</small></form></main><PublicFooter onNavigate={onNavigate} /></>}
  </div>
}

function PublicFooter({ onNavigate }: { onNavigate: (path: string) => void }) {
  return <footer className="public-footer"><button className="public-brand" onClick={() => onNavigate('/')}><span className="public-mark logo-image"><img src="/hope-empire-logo.png" alt="" /></span><span><strong>HOPE EMPIRE INTL</strong><small>Digital skills. Brighter futures.</small></span></button><span>Practical ICT learning for brighter futures.</span><div><button onClick={() => onNavigate('/about')}>About</button><button onClick={() => onNavigate('/contact')}>Contact</button><button onClick={() => onNavigate('/sign-in')}>Sign in</button></div></footer>
}
