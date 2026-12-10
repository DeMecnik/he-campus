<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\CentreTransaction;
use App\Models\Enrollment;
use App\Models\Payment;
use App\Models\User;
use App\Notifications\CentreDatabaseNotification;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\Rule;
use Illuminate\Support\Str;

class FinanceController extends Controller
{
    public const EXPENSE_CATEGORIES = [
        'Power', 'Computer Maintenance', 'New Gadget', 'Internet & Data', 'Rent',
        'Staff Salaries', 'Training Materials', 'Transport', 'Marketing',
        'Water & Sanitation', 'Office Supplies', 'Other',
    ];

    public const INCOME_CATEGORIES = ['Registration Fee', 'Workshop', 'Grant / Donation', 'Other'];

    public function index(): JsonResponse
    {
        $payments = Payment::with(['student:id,name,student_code', 'enrollment.course:id,name'])
            ->latest('payment_date')->limit(100)->get()->map(fn (Payment $payment) => [
                'id' => 'payment-' . $payment->id,
                'type' => 'income',
                'category' => 'Course Fee',
                'description' => 'Payment from ' . ($payment->student?->name ?? 'Student'),
                'student' => $payment->student?->name,
                'amount' => (float) $payment->amount,
                'date' => $payment->payment_date->toDateString(),
                'method' => $payment->method,
                'recorded_by' => 'Student payment',
            ]);
        $entries = CentreTransaction::with('recorder:id,name')->latest('transaction_date')->limit(200)->get()->map(fn (CentreTransaction $entry) => [
            'id' => 'entry-' . $entry->id,
            'type' => $entry->type,
            'category' => $entry->category,
            'description' => $entry->description,
            'student' => null,
            'amount' => (float) $entry->amount,
            'date' => $entry->transaction_date->toDateString(),
            'method' => $entry->payment_method,
            'recorded_by' => $entry->recorder?->name ?? 'Staff',
        ]);
        $monthStart = now()->startOfMonth();
        $income = (float) Payment::whereDate('payment_date', '>=', $monthStart)->whereDate('payment_date', '<=', now())->sum('amount')
            + (float) CentreTransaction::where('type', 'income')->whereDate('transaction_date', '>=', $monthStart)->whereDate('transaction_date', '<=', now())->sum('amount');
        $expenses = (float) CentreTransaction::where('type', 'expense')->whereDate('transaction_date', '>=', $monthStart)->whereDate('transaction_date', '<=', now())->sum('amount');
        $outstandingBalances = Enrollment::query()
            ->where('status', 'active')
            ->with(['student:id,name,student_code,email,phone', 'course:id,name,fee'])
            ->withSum('payments', 'amount')
            ->get()
            ->map(function (Enrollment $enrollment) {
                $fee = (float) $enrollment->course->fee;
                $paid = (float) ($enrollment->payments_sum_amount ?? 0);
                $balance = max(0, $fee - $paid);

                return [
                    'enrollment_id' => $enrollment->id,
                    'student_id' => $enrollment->student->id,
                    'student_code' => $enrollment->student->student_code,
                    'student_name' => $enrollment->student->name,
                    'student_email' => $enrollment->student->email,
                    'student_phone' => $enrollment->student->phone,
                    'course_name' => $enrollment->course->name,
                    'course_fee' => $fee,
                    'amount_paid' => $paid,
                    'balance' => $balance,
                    'balance_percentage' => $fee > 0 ? round(($balance / $fee) * 100, 1) : 0,
                ];
            })
            ->filter(fn (array $balance) => $balance['balance'] > 0)
            ->sortByDesc('balance')
            ->values();

        return response()->json([
            'data' => $payments->concat($entries)->sortByDesc('date')->take(100)->values(),
            'summary' => [
                'income' => $income,
                'expenses' => $expenses,
                'net' => $income - $expenses,
                'outstanding' => (float) $outstandingBalances->sum('balance'),
            ],
            'outstanding_balances' => $outstandingBalances,
            'trend' => $this->trend(),
            'income_categories' => self::INCOME_CATEGORIES,
            'expense_categories' => self::EXPENSE_CATEGORIES,
        ]);
    }

    public function store(Request $request): JsonResponse
    {
        $type = $request->input('type');
        $categories = $type === 'income' ? self::INCOME_CATEGORIES : self::EXPENSE_CATEGORIES;
        $data = $request->validate([
            'type' => ['required', Rule::in(['income', 'expense'])],
            'category' => ['required', Rule::in($categories)],
            'description' => ['required', 'string', 'max:180'],
            'amount' => ['required', 'numeric', 'gt:0', 'max:999999999'],
            'transaction_date' => ['required', 'date', 'before_or_equal:today'],
            'payment_method' => ['required', Rule::in(['cash', 'transfer', 'pos', 'other'])],
        ]);
        $entry = CentreTransaction::create([...$data, 'recorded_by' => $request->user()->id]);
        User::role(['administrator', 'Finance Officer'])->where('account_status', 'active')->where('id', '!=', $request->user()->id)->get()
            ->each(fn (User $recipient) => $recipient->notify(new CentreDatabaseNotification([
                'kind' => 'finance_activity', 'title' => 'Centre finances updated',
                'message' => $entry->category . ' ' . $entry->type . ' of ₦' . number_format((float) $entry->amount, 0) . ' was recorded.', 'link' => 'finance',
            ])));

        return response()->json(['message' => 'Transaction recorded.', 'id' => $entry->id], 201);
    }

    public function storeEnrollmentPayment(Request $request, Enrollment $enrollment): JsonResponse
    {
        abort_unless($enrollment->status === 'active', 422, 'Payments can only be recorded for active enrolments.');

        $data = $request->validate([
            'amount' => ['required', 'numeric', 'gt:0', 'max:999999999'],
            'payment_date' => ['required', 'date', 'before_or_equal:today'],
            'method' => ['required', Rule::in(['cash', 'transfer', 'pos', 'other'])],
        ]);

        $payment = DB::transaction(function () use ($enrollment, $data) {
            $lockedEnrollment = Enrollment::query()
                ->whereKey($enrollment->id)
                ->lockForUpdate()
                ->with('course:id,fee')
                ->withSum('payments', 'amount')
                ->firstOrFail();
            $balance = max(0, (float) $lockedEnrollment->course->fee - (float) ($lockedEnrollment->payments_sum_amount ?? 0));
            abort_if((float) $data['amount'] > $balance, 422, 'Payment cannot be greater than the outstanding balance.');

            return Payment::create([
                'student_id' => $lockedEnrollment->student_id,
                'enrollment_id' => $lockedEnrollment->id,
                'amount' => $data['amount'],
                'payment_date' => $data['payment_date'],
                'method' => $data['method'],
                'reference' => 'HE-' . Str::upper(Str::random(10)),
            ]);
        });
        $payment->load(['student.portalAccount', 'enrollment.course']);
        $payment->student->portalAccount?->notify(new CentreDatabaseNotification([
            'kind' => 'payment_received', 'title' => 'Course payment recorded',
            'message' => 'A payment of ₦' . number_format((float) $payment->amount, 0) . ' was applied to ' . $payment->enrollment->course->name . '.', 'link' => 'finance',
        ]));
        User::role(['administrator', 'Finance Officer'])->where('account_status', 'active')->where('id', '!=', $request->user()->id)->get()
            ->each(fn (User $recipient) => $recipient->notify(new CentreDatabaseNotification([
                'kind' => 'payment_received', 'title' => 'Course payment received',
                'message' => $payment->student->name . ' paid ₦' . number_format((float) $payment->amount, 0) . ' for ' . $payment->enrollment->course->name . '.', 'link' => 'finance',
            ])));

        return response()->json(['message' => 'Student course payment recorded.', 'id' => $payment->id], 201);
    }

    private function trend(): array
    {
        return collect(range(5, 0))->map(function (int $monthsAgo) {
            $month = now()->startOfMonth()->subMonths($monthsAgo);
            $income = (float) Payment::whereMonth('payment_date', $month->month)->whereYear('payment_date', $month->year)->sum('amount')
                + (float) CentreTransaction::where('type', 'income')->whereMonth('transaction_date', $month->month)->whereYear('transaction_date', $month->year)->sum('amount');
            $expenses = (float) CentreTransaction::where('type', 'expense')->whereMonth('transaction_date', $month->month)->whereYear('transaction_date', $month->year)->sum('amount');

            return ['month' => $month->format('M'), 'income' => $income, 'expenses' => $expenses, 'net' => $income - $expenses];
        })->all();
    }
}
