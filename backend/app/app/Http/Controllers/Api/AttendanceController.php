<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\AttendanceRecord;
use App\Models\Enrollment;
use App\Models\User;
use App\Notifications\CentreDatabaseNotification;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\Rule;

class AttendanceController extends Controller
{
    public function index(Request $request): JsonResponse
    {
        $date = $request->validate(['date' => ['nullable', 'date']])['date'] ?? today()->toDateString();
        $query = Enrollment::with(['student:id,name,student_code', 'course:id,name'])
            ->where('status', 'active')->orderBy('course_id');
        if (! $request->user()->hasRole('administrator')) {
            $query->whereIn('course_id', $request->user()->courses()->select('courses.id'));
        }

        $records = $query->get()->map(function (Enrollment $enrollment) use ($date) {
            $attendance = AttendanceRecord::where('enrollment_id', $enrollment->id)->whereDate('attendance_date', $date)->first();
            return [
                'enrollment_id' => $enrollment->id, 'student_id' => $enrollment->student_id,
                'student' => $enrollment->student->name, 'student_code' => $enrollment->student->student_code,
                'course_id' => $enrollment->course_id, 'course' => $enrollment->course->name,
                'status' => $attendance?->status,
            ];
        });

        return response()->json(['date' => $date, 'data' => $records]);
    }

    public function store(Request $request): JsonResponse
    {
        $data = $request->validate([
            'date' => ['required', 'date', 'before_or_equal:today'],
            'records' => ['required', 'array', 'min:1'],
            'records.*.enrollment_id' => ['required', 'integer', 'exists:enrollments,id'],
            'records.*.status' => ['required', Rule::in(['present', 'late', 'absent', 'excused'])],
        ]);
        $user = $request->user();
        DB::transaction(function () use ($data, $user) {
            foreach ($data['records'] as $record) {
                $enrollment = Enrollment::findOrFail($record['enrollment_id']);
                abort_unless($user->hasRole('administrator') || $user->courses()->whereKey($enrollment->course_id)->exists(), 403, 'You can only mark attendance for your assigned courses.');
                $attendance = AttendanceRecord::where('enrollment_id', $enrollment->id)
                    ->whereDate('attendance_date', $data['date'])->first();
                if ($attendance) {
                    $attendance->update(['status' => $record['status']]);
                } else {
                    AttendanceRecord::create([
                        'enrollment_id' => $enrollment->id,
                        'attendance_date' => $data['date'],
                        'status' => $record['status'],
                    ]);
                }
            }
        });

        foreach ($data['records'] as $record) {
            $enrollment = Enrollment::with(['student.portalAccount', 'course'])->find($record['enrollment_id']);
            $enrollment?->student->portalAccount?->notify(new CentreDatabaseNotification([
                'kind' => 'attendance_marked', 'title' => 'Attendance updated',
                'message' => 'Your tutor marked you ' . $record['status'] . ' for ' . $enrollment->course->name . '.', 'link' => 'attendance',
            ]));
        }

        return response()->json(['message' => 'Attendance saved.']);
    }
}
