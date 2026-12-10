<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\AttendanceRecord;
use App\Models\CentreTransaction;
use App\Models\Course;
use App\Models\Enrollment;
use App\Models\Payment;
use App\Models\Student;
use App\Models\StudentProgress;
use App\Models\User;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class DashboardController extends Controller
{
    public function __invoke(Request $request): JsonResponse
    {
        $user = $request->user();
        abort_if($user->hasRole('Student'), 403, 'Student accounts use the student portal dashboard.');
        if ($user->hasRole('Finance Officer')) {
            return app(FinanceController::class)->index();
        }
        if (! $user->hasRole('administrator')) {
            return $this->tutorDashboard($user);
        }

        $monthStart = now()->startOfMonth();
        $previousMonthStart = $monthStart->copy()->subMonth();
        $currentIntakes = Student::whereDate('registered_at', '>=', $monthStart)
            ->whereDate('registered_at', '<=', now())->count();
        $previousIntakes = Student::whereDate('registered_at', '>=', $previousMonthStart)
            ->whereDate('registered_at', '<=', $monthStart->copy()->subDay())->count();
        $attendanceThisMonth = AttendanceRecord::whereDate('attendance_date', '>=', $monthStart)
            ->whereDate('attendance_date', '<=', now())->where('status', '!=', 'pending_confirmation')->get(['status']);
        $attendanceRate = $attendanceThisMonth->isEmpty()
            ? 0
            : (int) round($attendanceThisMonth->whereIn('status', ['present', 'late'])->count() / $attendanceThisMonth->count() * 100);

        $intakeTrend = collect(range(5, 0))->map(function (int $monthsAgo) {
            $month = now()->startOfMonth()->subMonths($monthsAgo);

            return [
                'month' => $month->format('M'),
                'intakes' => Student::whereDate('registered_at', '>=', $month)
                    ->whereDate('registered_at', '<=', $month->copy()->endOfMonth())->count(),
            ];
        })->values();

        $courseDistribution = Course::query()
            ->where('status', 'active')
            ->withCount(['enrollments as learners' => fn ($query) => $query->where('status', 'active')])
            ->orderByDesc('learners')
            ->limit(5)
            ->get(['id', 'name', 'code'])
            ->map(fn (Course $course) => ['name' => $course->name, 'learners' => $course->learners])
            ->values();

        $attendanceTrend = collect(range(6, 0))->map(function (int $daysAgo) {
            $day = today()->subDays($daysAgo);
            $records = AttendanceRecord::whereDate('attendance_date', $day)->get(['status']);

            return [
                'day' => $day->format('D'),
                'present' => $records->whereIn('status', ['present', 'late'])->count(),
                'absent' => $records->where('status', 'absent')->count(),
            ];
        })->values();

        $outstandingFees = Enrollment::query()
            ->where('status', 'active')
            ->with(['course:id,fee', 'payments:id,enrollment_id,amount'])
            ->get()
            ->sum(fn (Enrollment $enrollment) => max(
                0,
                (float) $enrollment->course->fee - (float) $enrollment->payments->sum('amount'),
            ));

        $recentEnrollments = Enrollment::query()
            ->with(['student:id,name,student_code', 'course:id,name'])
            ->latest('enrollment_date')
            ->limit(6)
            ->get()
            ->map(fn (Enrollment $enrollment) => [
                'id' => $enrollment->id,
                'student' => $enrollment->student->name,
                'student_code' => $enrollment->student->student_code,
                'course' => $enrollment->course->name,
                'status' => $enrollment->status,
                'date' => $enrollment->enrollment_date->toDateString(),
            ])
            ->values();

        $financeTrend = collect(range(5, 0))->map(function (int $monthsAgo) {
            $month = now()->startOfMonth()->subMonths($monthsAgo);
            $income = (float) Payment::whereMonth('payment_date', $month->month)->whereYear('payment_date', $month->year)->sum('amount')
                + (float) CentreTransaction::where('type', 'income')->whereMonth('transaction_date', $month->month)->whereYear('transaction_date', $month->year)->sum('amount');
            $expenses = (float) CentreTransaction::where('type', 'expense')->whereMonth('transaction_date', $month->month)->whereYear('transaction_date', $month->year)->sum('amount');

            return ['month' => $month->format('M'), 'income' => $income, 'expenses' => $expenses];
        })->values();
        $incomeThisMonth = (float) Payment::whereMonth('payment_date', now()->month)->whereYear('payment_date', now()->year)->sum('amount')
            + (float) CentreTransaction::where('type', 'income')->whereMonth('transaction_date', now()->month)->whereYear('transaction_date', now()->year)->sum('amount');
        $expensesThisMonth = (float) CentreTransaction::where('type', 'expense')->whereMonth('transaction_date', now()->month)->whereYear('transaction_date', now()->year)->sum('amount');

        return response()->json([
            'stats' => [
                'students' => Student::count(),
                'new_intakes' => $currentIntakes,
                'intake_change' => $currentIntakes - $previousIntakes,
                'active_enrollments' => Enrollment::where('status', 'active')->count(),
                'active_courses' => Course::where('status', 'active')->count(),
                'staff' => User::where('account_status', 'active')->whereDoesntHave('roles', fn ($query) => $query->where('name', 'Student'))->count(),
                'attendance_rate' => $attendanceRate,
                'fees_collected' => (float) Payment::whereDate('payment_date', '>=', $monthStart)
                    ->whereDate('payment_date', '<=', now())->sum('amount'),
                'income' => $incomeThisMonth,
                'expenses' => $expensesThisMonth,
                'net' => $incomeThisMonth - $expensesThisMonth,
                'outstanding_fees' => (float) $outstandingFees,
            ],
            'intake_trend' => $intakeTrend,
            'course_distribution' => $courseDistribution,
            'attendance_trend' => $attendanceTrend,
            'finance_trend' => $financeTrend,
            'recent_enrollments' => $recentEnrollments,
            'updated_at' => now()->toIso8601String(),
        ]);
    }

    private function tutorDashboard(User $user): JsonResponse
    {
        $courseIds = $user->courses()->pluck('courses.id');
        abort_if($courseIds->isEmpty() && ! $user->hasAnyRole(['Web Development Tutor', 'Computer Basics Tutor', 'Graphic Design Tutor', 'Data Analytics Tutor', 'Computer Hardware Tutor', 'Networking Tutor', 'Cybersecurity Tutor']), 403, 'Your account has no dashboard role assigned.');
        $studentQuery = Student::whereHas('enrollments', fn ($query) => $query->whereIn('course_id', $courseIds));
        $progress = StudentProgress::where('staff_id', $user->id)->with(['student:id,name,student_code', 'course:id,name'])->latest('recorded_at')->limit(8)->get();
        $progressTrend = collect(range(5, 0))->map(function (int $monthsAgo) use ($user) {
            $month = now()->startOfMonth()->subMonths($monthsAgo);
            $records = StudentProgress::where('staff_id', $user->id)
                ->whereMonth('recorded_at', $month->month)->whereYear('recorded_at', $month->year)
                ->whereNotNull('score')->whereNotNull('max_score')->get(['score', 'max_score']);

            return ['month' => $month->format('M'), 'average' => $records->isEmpty() ? 0 : round($records->avg(fn ($record) => $record->max_score > 0 ? $record->score / $record->max_score * 100 : 0), 1)];
        })->values();
        $attendance = AttendanceRecord::whereHas('enrollment', fn ($query) => $query->whereIn('course_id', $courseIds))
            ->where('status', '!=', 'pending_confirmation')->get(['status']);
        $attendanceRate = $attendance->isEmpty() ? 0 : (int) round($attendance->whereIn('status', ['present', 'late'])->count() / $attendance->count() * 100);

        return response()->json([
            'view' => 'tutor',
            'user' => ['name' => $user->name, 'roles' => $user->getRoleNames()->values()],
            'stats' => [
                'learners' => $studentQuery->count(),
                'courses' => $courseIds->count(),
                'progress_entries' => StudentProgress::where('staff_id', $user->id)->count(),
                'attendance_rate' => $attendanceRate,
            ],
            'courses' => $user->courses()->get(['courses.id', 'courses.name', 'courses.code']),
            'progress_trend' => $progressTrend,
            'recent_progress' => $progress->map(fn (StudentProgress $entry) => [
                'id' => $entry->id, 'student' => $entry->student->name, 'student_code' => $entry->student->student_code,
                'course' => $entry->course->name, 'assessment_title' => $entry->assessment_title,
                'score' => $entry->score, 'max_score' => $entry->max_score, 'note' => $entry->note,
                'recorded_at' => $entry->recorded_at->toDateString(),
            ])->values(),
            'updated_at' => now()->toIso8601String(),
        ]);
    }
}
