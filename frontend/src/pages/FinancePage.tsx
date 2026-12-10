import { useEffect, useState, type FormEvent, type ReactNode } from 'react'
import { ArrowDownLeft, ArrowUpRight, Plus, Wallet } from 'lucide-react'
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { api } from '../lib/api'
import { localDateToday } from '../lib/date'
import './Pages.css'

type FinanceData = {
  data: { id: string; type: 'income' | 'expense'; category: string; description: string; amount: number; date: string; method: string; recorded_by: string }[]
  summary: { income: number; expenses: number; net: number; outstanding: number }
  outstanding_balances: OutstandingBalance[]
  trend: { month: string; income: number; expenses: number; net: number }[]
  income_categories: string[]
  expense_categories: string[]
}
type OutstandingBalance = {
  enrollment_id: number
  student_code: string
  student_name: string
  student_email: string | null
  student_phone: string
  course_name: string
  course_fee: number
  amount_paid: number
  balance: number
  balance_percentage: number
}
const money = new Intl.NumberFormat('en-NG', { style: 'currency', currency: 'NGN', maximumFractionDigits: 0 })

export function FinancePage() {
  const [report, setReport] = useState<FinanceData | null>(null)
  const [type, setType] = useState<'income' | 'expense'>('income')
  const [formOpen, setFormOpen] = useState(false)
  const [paymentEnrollment, setPaymentEnrollment] = useState<OutstandingBalance | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [form, setForm] = useState({ category: '', description: '', amount: '', transaction_date: localDateToday(), payment_method: 'cash' })
  const [paymentForm, setPaymentForm] = useState({ amount: '', payment_date: localDateToday(), method: 'cash' })

  async function load() {
    try {
      const { data } = await api.get<FinanceData>('/finance')
      setReport(data)
      if (!form.category) setForm((current) => ({ ...current, category: (type === 'income' ? data.income_categories : data.expense_categories)[0] ?? '' }))
    } catch { setError('Could not load finance records.') }
  }
  useEffect(() => { void load() }, [])

  function changeType(next: 'income' | 'expense') {
    setType(next)
    setForm((current) => ({ ...current, category: (next === 'income' ? report?.income_categories : report?.expense_categories)?.[0] ?? '' }))
  }
  async function submit(event: FormEvent) {
    event.preventDefault(); setBusy(true); setError('')
    try {
      await api.post('/finance/transactions', { ...form, type, amount: Number(form.amount) })
      setFormOpen(false); setForm((current) => ({ ...current, description: '', amount: '' })); await load()
    } catch (reason) {
      const data = (reason as { response?: { data?: { message?: string; errors?: Record<string, string[]> } } }).response?.data
      setError(data?.message ?? (data?.errors ? Object.values(data.errors)[0]?.[0] : undefined) ?? 'Could not save this transaction.')
    } finally { setBusy(false) }
  }

  async function submitEnrollmentPayment(event: FormEvent) {
    event.preventDefault()
    if (!paymentEnrollment) return
    setBusy(true); setError('')
    try {
      await api.post(`/finance/enrollments/${paymentEnrollment.enrollment_id}/payments`, { ...paymentForm, amount: Number(paymentForm.amount) })
      setPaymentEnrollment(null)
      setPaymentForm((current) => ({ ...current, amount: '' }))
      await load()
    } catch (reason) {
      const data = (reason as { response?: { data?: { message?: string; errors?: Record<string, string[]> } } }).response?.data
      setError(data?.message ?? (data?.errors ? Object.values(data.errors)[0]?.[0] : undefined) ?? 'Could not record this course payment.')
    } finally { setBusy(false) }
  }

  return <div className="page-stack">
    <section className="page-title-row"><div><span className="page-overline">CENTRE FINANCES</span><h1>Income &amp; expenses</h1><p>Track money in and out, with monthly totals and a clear net balance.</p></div><button className="primary-button" onClick={() => setFormOpen((value) => !value)}><Plus size={16} /> Record transaction</button></section>
    {error && <div className="page-error">{error}<button onClick={() => void load()}>Retry</button></div>}
    <section className="finance-summary-grid">
      <SummaryCard label="Income this month" value={money.format(report?.summary.income ?? 0)} tone="income" icon={<ArrowDownLeft size={17} />} />
      <SummaryCard label="Expenses this month" value={money.format(report?.summary.expenses ?? 0)} tone="expense" icon={<ArrowUpRight size={17} />} />
      <SummaryCard label="Net position" value={money.format(report?.summary.net ?? 0)} tone="net" icon={<Wallet size={17} />} />
    </section>
    <section className="page-panel"><div className="roster-toolbar"><div><span className="page-overline">FEES DUE</span><h2>Outstanding balances</h2><p>See which students still owe course fees and the unpaid share for each enrolment.</p></div><div className="outstanding-total"><span>Total outstanding</span><strong>{money.format(report?.summary.outstanding ?? 0)}</strong><small>{report?.outstanding_balances.length ?? 0} unpaid enrolments</small></div></div>
      {paymentEnrollment && <form className="data-form debt-payment-form" onSubmit={submitEnrollmentPayment}>
        <div className="wide-field debt-payment-context"><strong>Record a course payment</strong><span>{paymentEnrollment.student_name} · {paymentEnrollment.course_name}</span><small>Balance remaining: {money.format(paymentEnrollment.balance)}</small></div>
        <label>Amount (₦)<input required type="number" min="1" max={paymentEnrollment.balance} step="1" value={paymentForm.amount} onChange={(event) => setPaymentForm({ ...paymentForm, amount: event.target.value })} placeholder="0" /></label>
        <label>Date<input required type="date" max={localDateToday()} value={paymentForm.payment_date} onChange={(event) => setPaymentForm({ ...paymentForm, payment_date: event.target.value })} /></label>
        <label>Payment method<select value={paymentForm.method} onChange={(event) => setPaymentForm({ ...paymentForm, method: event.target.value })}><option value="cash">Cash</option><option value="transfer">Bank transfer</option><option value="pos">POS</option><option value="other">Other</option></select></label>
        <div className="form-actions wide-field"><button type="button" className="secondary-button" onClick={() => setPaymentEnrollment(null)}>Cancel</button><button className="primary-button" disabled={busy}>{busy ? 'Saving…' : 'Save course payment'}</button></div>
      </form>}
      <div className="wide-table"><table className="debt-table"><thead><tr><th>STUDENT</th><th>COURSE</th><th>COURSE FEE</th><th>PAID</th><th>BALANCE DUE</th><th>UNPAID</th><th></th></tr></thead><tbody>{(report?.outstanding_balances ?? []).map((balance) => <tr key={balance.enrollment_id}><td><strong className="directory-name">{balance.student_name}</strong><span className="directory-email">{balance.student_code} · {balance.student_phone}</span></td><td>{balance.course_name}</td><td>{money.format(balance.course_fee)}</td><td>{money.format(balance.amount_paid)}</td><td className="expense-amount"><strong>{money.format(balance.balance)}</strong></td><td><div className="debt-percentage"><div className="debt-progress" role="progressbar" aria-label={`${balance.student_name} unpaid course fee`} aria-valuenow={balance.balance_percentage} aria-valuemin={0} aria-valuemax={100}><span style={{ width: `${Math.min(100, balance.balance_percentage)}%` }} /></div><strong>{balance.balance_percentage}%</strong></div></td><td><button className="secondary-button debt-record-button" onClick={() => { setPaymentEnrollment(balance); setPaymentForm((current) => ({ ...current, amount: '' })); setError('') }}>Record payment</button></td></tr>)}{report?.outstanding_balances.length === 0 && <tr><td colSpan={7} className="empty-table">No outstanding course balances. All active enrolments are paid up.</td></tr>}{!report && <tr><td colSpan={7} className="empty-table">Loading outstanding balances…</td></tr>}</tbody></table></div>
    </section>
    {formOpen && <section className="page-panel transaction-panel"><div className="page-panel-heading"><div className={`panel-icon ${type === 'income' ? 'green-panel-icon' : 'amber-panel-icon'}`}><Wallet size={18} /></div><div><h2>Record a transaction</h2><p>Use Outstanding balances to record a student course payment against their fee.</p></div></div>
      <form className="data-form transaction-form" onSubmit={submit}>
        <label>Transaction type<select value={type} onChange={(event) => changeType(event.target.value as 'income' | 'expense')}><option value="income">Income</option><option value="expense">Expense</option></select></label>
        <label>Category<select required value={form.category} onChange={(event) => setForm({ ...form, category: event.target.value })}>{(type === 'income' ? report?.income_categories : report?.expense_categories)?.map((category) => <option key={category}>{category}</option>)}</select></label>
        <label>Description<input required maxLength={180} value={form.description} onChange={(event) => setForm({ ...form, description: event.target.value })} placeholder={type === 'income' ? 'e.g. Weekend workshop' : 'e.g. Generator fuel for December'} /></label>
        <label>Amount (₦)<input required type="number" min="1" step="100" value={form.amount} onChange={(event) => setForm({ ...form, amount: event.target.value })} placeholder="0" /></label>
        <label>Date<input required type="date" max={localDateToday()} value={form.transaction_date} onChange={(event) => setForm({ ...form, transaction_date: event.target.value })} /></label>
        <label>Payment method<select value={form.payment_method} onChange={(event) => setForm({ ...form, payment_method: event.target.value })}><option value="cash">Cash</option><option value="transfer">Bank transfer</option><option value="pos">POS</option><option value="other">Other</option></select></label>
        <div className="form-actions wide-field"><button type="button" className="secondary-button" onClick={() => setFormOpen(false)}>Cancel</button><button className="primary-button" disabled={busy}>{busy ? 'Saving…' : 'Save transaction'}</button></div>
      </form>
    </section>}
    <section className="page-panel"><div className="page-panel-heading"><div><span className="page-overline">CASH FLOW</span><h2>Income vs expenses</h2><p>Monthly totals from recorded student payments and centre transactions.</p></div></div>
      <div className="finance-chart"><ResponsiveContainer width="100%" height="100%"><BarChart data={report?.trend ?? []} margin={{ top: 10, right: 10, left: -15, bottom: 0 }}><CartesianGrid vertical={false} stroke="#edf0ee" strokeDasharray="4 5" /><XAxis dataKey="month" axisLine={false} tickLine={false} tick={{ fill: '#87918d', fontSize: 12 }} dy={8} /><YAxis axisLine={false} tickLine={false} tick={{ fill: '#87918d', fontSize: 10 }} tickFormatter={(value) => value === 0 ? '₦0' : `₦${Math.round(Number(value) / 1000)}k`} /><Tooltip formatter={(value) => money.format(Number(value))} contentStyle={{ border: '1px solid #e8ece9', borderRadius: 12 }} /><Bar dataKey="income" name="Income" fill="#0649c9" radius={[5, 5, 0, 0]} maxBarSize={26} /><Bar dataKey="expenses" name="Expenses" fill="#b88a5a" radius={[5, 5, 0, 0]} maxBarSize={26} /></BarChart></ResponsiveContainer>{report?.trend.every((month) => month.income === 0 && month.expenses === 0) && <div className="chart-empty-note">No transactions have been recorded yet. This chart will fill in as entries are added.</div>}</div>
    </section>
    <section className="page-panel"><div className="roster-toolbar"><div><h2>Transaction ledger</h2><p>Student payments, other income, and expenses</p></div></div><div className="wide-table"><table><thead><tr><th>TRANSACTION</th><th>CATEGORY</th><th>DATE</th><th>METHOD</th><th>RECORDED BY</th><th>AMOUNT</th></tr></thead><tbody>{(report?.data ?? []).map((entry) => <tr key={entry.id}><td><span className={`ledger-icon ${entry.type}`}><Wallet size={14} /></span><strong className="directory-name">{entry.description}</strong></td><td>{entry.category}</td><td>{new Intl.DateTimeFormat('en-NG', { day: 'numeric', month: 'short', year: 'numeric' }).format(new Date(`${entry.date}T00:00:00`))}</td><td>{entry.method}</td><td>{entry.recorded_by}</td><td className={entry.type === 'income' ? 'income-amount' : 'expense-amount'}>{entry.type === 'income' ? '+' : '−'}{money.format(entry.amount)}</td></tr>)}{report?.data.length === 0 && <tr><td colSpan={6} className="empty-table">No income or expenses have been recorded yet.</td></tr>}</tbody></table></div></section>
  </div>
}

function SummaryCard({ label, value, tone, icon }: { label: string; value: string; tone: string; icon: ReactNode }) {
  return <article className={`summary-card ${tone}`}><span className="summary-icon">{icon}</span><span className="summary-label">{label}</span><strong>{value}</strong><small>Month to date</small></article>
}
