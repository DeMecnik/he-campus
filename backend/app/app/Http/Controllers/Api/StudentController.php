<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Course;
use App\Models\Enrollment;
use App\Models\Payment;
use App\Models\Student;
use App\Models\User;
use App\Notifications\CentreDatabaseNotification;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;

class StudentController extends Controller
{
    public function index(Request $request): JsonResponse
    {
        $query = Student::query()->with(['enrollments.course:id,name,code']);
        if (! $request->user()->hasRole('administrator')) {
            $courseIds = $request->user()->courses()->pluck('courses.id');
            $query->whereHas('enrollments', fn ($enrollments) => $enrollments->whereIn('course_id', $courseIds));
            $query->with(['enrollments' => fn ($enrollments) => $enrollments->whereIn('course_id', $courseIds)->with('course:id,name,code')]);
        }
        if ($search = trim((string) $request->query('search', ''))) {
            $query->where(fn ($students) => $students
                ->where('name', 'like', "%{$search}%")
                ->orWhere('student_code', 'like', "%{$search}%")
                ->orWhere('email', 'like', "%{$search}%"));
        }

        $students = $query->latest('registered_at')->paginate(50);
        $students->getCollection()->transform(fn (Student $student) => $this->studentPayload($student));

        return response()->json($students);
    }

    public function store(Request $request): JsonResponse
    {
        $data = $request->validate([
            'name' => ['required', 'string', 'max:120'],
            'email' => ['nullable', 'email', 'max:190', 'unique:students,email'],
            'phone' => ['required', 'string', 'max:40'],
            'date_of_birth' => ['required', 'date', 'before:today'],
            'gender' => ['nullable', 'in:female,male,prefer_not_to_say'],
            'address' => ['nullable', 'string', 'max:1000'],
            'guardian_name' => ['nullable', 'string', 'max:120'],
            'guardian_phone' => ['nullable', 'string', 'max:40'],
            'course_id' => ['required', 'exists:courses,id'],
            'amount_paid' => ['nullable', 'numeric', 'min:0'],
            'payment_method' => ['nullable', 'in:cash,transfer,pos,other'],
        ]);

        $student = DB::transaction(function () use ($data) {
            $course = Course::findOrFail($data['course_id']);
            abort_unless($course->status === 'active', 422, 'Choose an active course.');
            abort_if((float) ($data['amount_paid'] ?? 0) > (float) $course->fee, 422, 'The initial payment cannot exceed the course fee.');
            $student = Student::create([
                'student_code' => $this->newStudentCode(),
                'name' => $data['name'],
                'email' => $data['email'] ?? null,
                'phone' => $data['phone'],
                'date_of_birth' => $data['date_of_birth'],
                'gender' => $data['gender'] ?? null,
                'address' => $data['address'] ?? null,
                'guardian_name' => $data['guardian_name'] ?? null,
                'guardian_phone' => $data['guardian_phone'] ?? null,
                'course_interest' => $course->name,
                'status' => 'active',
                'registered_at' => today(),
            ]);
            $enrollment = Enrollment::create([
                'student_id' => $student->id,
                'course_id' => $course->id,
                'enrollment_date' => today(),
                'status' => 'active',
            ]);
            if ((float) ($data['amount_paid'] ?? 0) > 0) {
                Payment::create([
                    'student_id' => $student->id,
                    'enrollment_id' => $enrollment->id,
                    'amount' => $data['amount_paid'],
                    'payment_date' => today(),
                    'method' => $data['payment_method'] ?? 'cash',
                    'reference' => 'HE-' . Str::upper(Str::random(10)),
                ]);
            }

            return $student->load('enrollments.course:id,name,code');
        });

        $payload = [
            'kind' => 'new_intake',
            'title' => 'New student intake',
            'message' => $student->name . ' registered for ' . Course::find($data['course_id'])->name . '.',
            'link' => 'students',
        ];
        User::query()->where('account_status', 'active')
            ->whereDoesntHave('roles', fn ($query) => $query->where('name', 'Student'))
            ->get()->each(fn (User $staff) => $staff->notify(new CentreDatabaseNotification($payload)));

        $course = Course::with('staff.roles')->find($data['course_id']);
        $course->staff->filter(fn (User $staff) => $staff->getRoleNames()->contains(fn (string $role) => str_ends_with($role, 'Tutor')))
            ->each(fn (User $tutor) => $tutor->notify(new CentreDatabaseNotification([
                'kind' => 'course_intake', 'title' => 'New learner in your course',
                'message' => $student->name . ' joined ' . $course->name . '. Their attendance and progress are now in your course workspace.',
                'link' => 'students',
            ])));

        return response()->json(['data' => $this->studentPayload($student), 'message' => 'Student registered successfully.'], 201);
    }

    private function newStudentCode(): string
    {
        do {
            $code = 'HE-' . now()->format('y') . '-' . Str::upper(Str::random(6));
        } while (Student::where('student_code', $code)->exists());

        return $code;
    }

    private function studentPayload(Student $student): array
    {
        $enrollments = $student->enrollments->sortByDesc('enrollment_date');
        $enrollment = $enrollments->first();

        return [
            'id' => $student->id,
            'student_code' => $student->student_code,
            'name' => $student->name,
            'email' => $student->email,
            'phone' => $student->phone,
            'age' => $student->date_of_birth?->age,
            'date_of_birth' => $student->date_of_birth?->toDateString(),
            'gender' => $student->gender,
            'address' => $student->address,
            'guardian_name' => $student->guardian_name,
            'guardian_phone' => $student->guardian_phone,
            'course' => $enrollments->pluck('course.name')->filter()->unique()->implode(', ') ?: ($student->course_interest ?? ''),
            'status' => $student->status,
            'registered_at' => $student->registered_at?->toDateString(),
        ];
    }
}
