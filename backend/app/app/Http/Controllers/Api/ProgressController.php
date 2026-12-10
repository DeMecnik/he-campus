<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Student;
use App\Models\StudentProgress;
use App\Models\User;
use App\Notifications\CentreDatabaseNotification;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class ProgressController extends Controller
{
    public function index(Request $request): JsonResponse
    {
        $query = StudentProgress::with(['student:id,name,student_code', 'course:id,name', 'staff:id,name'])->latest('recorded_at');
        if (! $request->user()->hasRole('administrator')) {
            $query->where('staff_id', $request->user()->id);
        }

        return response()->json(['data' => $query->limit(100)->get()]);
    }

    public function store(Request $request): JsonResponse
    {
        $data = $request->validate([
            'student_id' => ['required', 'exists:students,id'],
            'course_id' => ['required', 'exists:courses,id'],
            'assessment_title' => ['required', 'string', 'max:140'],
            'score' => ['nullable', 'numeric', 'min:0'],
            'max_score' => ['nullable', 'numeric', 'gt:0'],
            'note' => ['nullable', 'string', 'max:2000'],
            'recorded_at' => ['required', 'date', 'before_or_equal:today'],
        ]);
        if (($data['score'] ?? null) !== null && ($data['max_score'] ?? null) !== null && $data['score'] > $data['max_score']) {
            return response()->json(['message' => 'Score cannot exceed the maximum score.'], 422);
        }

        $user = $request->user();
        abort_unless($user->hasRole('administrator') || $user->courses()->whereKey($data['course_id'])->exists(), 403, 'You can only record progress for your assigned courses.');
        abort_unless(Student::whereKey($data['student_id'])->whereHas('enrollments', fn ($query) => $query->where('course_id', $data['course_id']))->exists(), 422, 'This student is not enrolled in the selected course.');

        $entry = StudentProgress::create([...$data, 'staff_id' => $user->id]);
        $student = Student::with('portalAccount')->find($data['student_id']);
        $student?->portalAccount?->notify(new CentreDatabaseNotification([
            'kind' => 'progress_recorded', 'title' => 'Learning progress updated',
            'message' => 'Your tutor added “' . $entry->assessment_title . '” to your performance history.', 'link' => 'progress',
        ]));

        return response()->json(['message' => 'Student progress recorded.', 'id' => $entry->id], 201);
    }
}
