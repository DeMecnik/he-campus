<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\AssignmentSubmission;
use App\Models\Course;
use App\Models\CourseAssignment;
use App\Models\StudentProgress;
use App\Models\User;
use App\Notifications\CentreDatabaseNotification;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class CourseAssignmentController extends Controller
{
    public function index(Request $request): JsonResponse
    {
        $user = $request->user();
        $courseQuery = Course::query()->where('status', 'active');
        if (! $user->hasRole('administrator')) {
            $courseQuery->whereIn('id', $user->courses()->select('courses.id'));
        }
        $courses = $courseQuery->orderBy('name')->get(['id', 'name', 'code']);
        $assignments = CourseAssignment::query()
            ->with(['course:id,name', 'creator:id,name', 'submissions.student:id,name,student_code'])
            ->whereIn('course_id', $courses->pluck('id'))
            ->latest()->get()->map(fn (CourseAssignment $assignment) => [
                'id' => $assignment->id, 'title' => $assignment->title,
                'instructions' => $assignment->instructions, 'course_id' => $assignment->course_id,
                'course' => $assignment->course->name, 'due_date' => $assignment->due_date?->toDateString(),
                'max_score' => (float) $assignment->max_score, 'created_by' => $assignment->creator->name,
                'submissions' => $assignment->submissions->map(fn (AssignmentSubmission $submission) => [
                    'id' => $submission->id, 'student_id' => $submission->student_id,
                    'student' => $submission->student->name, 'student_code' => $submission->student->student_code,
                    'text' => $submission->submission_text, 'submitted_at' => $submission->submitted_at?->toIso8601String(),
                    'score' => $submission->score, 'feedback' => $submission->feedback,
                ])->values(),
            ])->values();

        return response()->json(['courses' => $courses, 'data' => $assignments]);
    }

    public function store(Request $request): JsonResponse
    {
        $data = $request->validate([
            'course_id' => ['required', 'integer', 'exists:courses,id'],
            'title' => ['required', 'string', 'max:160'],
            'instructions' => ['required', 'string', 'max:6000'],
            'due_date' => ['nullable', 'date', 'after_or_equal:today'],
            'max_score' => ['required', 'numeric', 'gt:0', 'max:100000'],
        ]);
        $user = $request->user();
        abort_unless($user->hasRole('administrator') || $user->courses()->whereKey($data['course_id'])->exists(), 403, 'You can only assign work for your assigned courses.');
        $assignment = CourseAssignment::create([...$data, 'created_by' => $user->id]);
        $course = Course::with('enrollments.student.portalAccount')->findOrFail($assignment->course_id);
        foreach ($course->enrollments->where('status', 'active')->pluck('student.portalAccount')->filter()->unique('id') as $studentUser) {
            $studentUser->notify(new CentreDatabaseNotification([
                'kind' => 'assignment_published', 'title' => 'New course assignment',
                'message' => $assignment->title . ' is ready in ' . $course->name . '.', 'link' => 'assignments',
            ]));
        }

        return response()->json(['message' => 'Assignment published.', 'id' => $assignment->id], 201);
    }

    public function grade(Request $request, CourseAssignment $assignment, AssignmentSubmission $submission): JsonResponse
    {
        $user = $request->user();
        abort_unless($submission->assignment_id === $assignment->id, 404);
        abort_unless($user->hasRole('administrator') || $user->courses()->whereKey($assignment->course_id)->exists(), 403, 'You can only grade submissions for your assigned courses.');
        $data = $request->validate([
            'score' => ['nullable', 'numeric', 'min:0', 'max:' . (float) $assignment->max_score],
            'feedback' => ['nullable', 'string', 'max:2000'],
        ]);
        $submission->update(['score' => $data['score'] ?? null, 'feedback' => $data['feedback'] ?? null]);
        $progress = StudentProgress::firstOrNew([
            'student_id' => $submission->student_id,
            'course_id' => $assignment->course_id,
            'assessment_title' => $assignment->title,
        ]);
        $progress->fill([
            'staff_id' => $user->id,
            'score' => $data['score'] ?? null,
            'max_score' => $assignment->max_score,
            'note' => $data['feedback'] ?? null,
            'recorded_at' => today(),
        ])->save();
        $submission->load('student.portalAccount');
        $studentUser = $submission->student->portalAccount;
        $studentUser?->notify(new CentreDatabaseNotification([
            'kind' => 'progress_recorded', 'title' => 'Assignment feedback available',
            'message' => 'Your tutor reviewed “' . $assignment->title . '”. Open your learning history to see the result.', 'link' => 'progress',
        ]));

        return response()->json(['message' => 'Submission reviewed and added to student performance history.']);
    }
}
