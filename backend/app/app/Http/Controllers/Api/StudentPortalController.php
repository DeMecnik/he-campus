<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\AssignmentSubmission;
use App\Models\AttendanceRecord;
use App\Models\CourseAssignment;
use App\Models\Enrollment;
use App\Models\Student;
use App\Models\StudentProgress;
use App\Models\User;
use App\Notifications\CentreDatabaseNotification;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

class StudentPortalController extends Controller
{
    private function student(Request $request): Student
    {
        abort_unless($request->user()->hasRole('Student') && $request->user()->student_id, 403, 'This account is not linked to an approved student record.');
        return Student::findOrFail($request->user()->student_id);
    }

    public function index(Request $request): JsonResponse
    {
        $student = $this->student($request);
        $enrollments = Enrollment::query()->with(['course:id,name,code,fee'])
            ->where('student_id', $student->id)->where('status', 'active')->get();
        $enrollmentRows = $enrollments->map(function (Enrollment $enrollment) {
            $today = AttendanceRecord::where('enrollment_id', $enrollment->id)->whereDate('attendance_date', today())->first();
            return [
                'enrollment_id' => $enrollment->id, 'course_id' => $enrollment->course_id,
                'course' => $enrollment->course->name, 'course_code' => $enrollment->course->code,
                'attendance_today' => $today?->status,
            ];
        })->values();
        $courseIds = $enrollments->pluck('course_id');
        $assignments = CourseAssignment::with(['course:id,name', 'submissions' => fn ($query) => $query->where('student_id', $student->id)])
            ->whereIn('course_id', $courseIds)->latest()->get()->map(fn (CourseAssignment $assignment) => [
                'id' => $assignment->id, 'title' => $assignment->title, 'instructions' => $assignment->instructions,
                'course' => $assignment->course->name, 'course_id' => $assignment->course_id,
                'max_score' => (float) $assignment->max_score,
                'due_date' => $assignment->due_date?->toDateString(),
                'submission' => $assignment->submissions->first() ? [
                    'text' => $assignment->submissions->first()->submission_text,
                    'submitted_at' => $assignment->submissions->first()->submitted_at?->toIso8601String(),
                    'score' => $assignment->submissions->first()->score,
                    'feedback' => $assignment->submissions->first()->feedback,
                ] : null,
            ])->values();
        $progress = StudentProgress::with(['course:id,name', 'staff:id,name'])
            ->where('student_id', $student->id)->latest('recorded_at')->limit(20)->get()
            ->map(fn (StudentProgress $entry) => [
                'id' => $entry->id, 'course' => $entry->course->name,
                'assessment' => $entry->assessment_title, 'score' => $entry->score,
                'max_score' => $entry->max_score, 'note' => $entry->note,
                'tutor' => $entry->staff->name, 'date' => $entry->recorded_at->toDateString(),
            ])->values();

        return response()->json([
            'student' => ['id' => $student->id, 'name' => $student->name, 'student_code' => $student->student_code],
            'enrollments' => $enrollmentRows,
            'assignments' => $assignments,
            'progress' => $progress,
            'progress_count' => StudentProgress::where('student_id', $student->id)->count(),
            'attendance_count' => AttendanceRecord::whereHas('enrollment', fn ($query) => $query->where('student_id', $student->id))->count(),
            'attendance_history' => AttendanceRecord::whereHas('enrollment', fn ($query) => $query->where('student_id', $student->id))
                ->with('enrollment.course:id,name')->latest('attendance_date')->limit(20)->get()
                ->map(fn (AttendanceRecord $record) => ['course' => $record->enrollment->course->name, 'date' => $record->attendance_date->toDateString(), 'status' => $record->status === 'pending_confirmation' ? 'Awaiting tutor confirmation' : ucfirst($record->status)])->values(),
        ]);
    }

    public function checkIn(Request $request, Enrollment $enrollment): JsonResponse
    {
        $student = $this->student($request);
        abort_unless($enrollment->student_id === $student->id && $enrollment->status === 'active', 404, 'Active course enrolment not found.');
        $record = DB::transaction(function () use ($enrollment) {
            $existing = AttendanceRecord::where('enrollment_id', $enrollment->id)->whereDate('attendance_date', today())->first();
            if ($existing) return $existing;
            return AttendanceRecord::create(['enrollment_id' => $enrollment->id, 'attendance_date' => today(), 'status' => 'pending_confirmation']);
        });

        if ($record->wasRecentlyCreated) {
            $enrollment->load('course.staff');
            $enrollment->course->staff->filter(fn (User $tutor) => $tutor->getRoleNames()->contains(fn (string $role) => str_ends_with($role, 'Tutor')))
                ->each(fn (User $tutor) => $tutor->notify(new CentreDatabaseNotification([
                    'kind' => 'student_checkin', 'title' => 'Attendance confirmation needed',
                    'message' => $student->name . ' checked in for ' . $enrollment->course->name . '. Confirm present, late, absent, or excused in Attendance.', 'link' => 'attendance',
                ])));
        }

        return response()->json(['message' => $record->wasRecentlyCreated ? 'Check-in sent to your tutor for confirmation.' : 'Attendance is already recorded for this course today.', 'status' => $record->status]);
    }

    public function submitAssignment(Request $request, CourseAssignment $assignment): JsonResponse
    {
        $student = $this->student($request);
        abort_unless(Enrollment::where('student_id', $student->id)->where('course_id', $assignment->course_id)->where('status', 'active')->exists(), 404, 'Assignment not found for your active courses.');
        abort_if($assignment->due_date && $assignment->due_date->lt(today()), 422, 'The due date has passed; this assignment can no longer be submitted.');
        $data = $request->validate(['submission_text' => ['required', 'string', 'min:5', 'max:10000']]);
        AssignmentSubmission::updateOrCreate(
            ['assignment_id' => $assignment->id, 'student_id' => $student->id],
            ['submission_text' => $data['submission_text'], 'submitted_at' => now()],
        );

        $assignment->load('course.staff');
        $assignment->course->staff->each(fn (User $tutor) => $tutor->notify(new CentreDatabaseNotification([
            'kind' => 'assignment_submitted', 'title' => 'Assignment submitted',
            'message' => $student->name . ' submitted “' . $assignment->title . '”.', 'link' => 'assignments',
        ])));

        return response()->json(['message' => 'Assignment submitted to your tutor.']);
    }
}
