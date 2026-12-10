<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\User;
use App\Models\Student;
use App\Models\Course;
use App\Notifications\CentreDatabaseNotification;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Illuminate\Validation\Rule;
use Spatie\Permission\Models\Role;

class AuthController extends Controller
{
    public const STAFF_ROLES = [
        'Web Development Tutor', 'Computer Basics Tutor', 'Graphic Design Tutor',
        'Data Analytics Tutor', 'Computer Hardware Tutor', 'Networking Tutor',
        'Cybersecurity Tutor', 'Finance Officer', 'administrator',
    ];
    public const SIGNUP_ROLES = [...self::STAFF_ROLES, 'Student'];
    private const DEFAULT_TUTOR_COURSES = [
        'Web Development Tutor' => 'WEB-201', 'Computer Basics Tutor' => 'ICT-101',
        'Graphic Design Tutor' => 'GFX-110', 'Data Analytics Tutor' => 'DATA-220',
        'Computer Hardware Tutor' => 'HW-105', 'Networking Tutor' => 'NET-205',
        'Cybersecurity Tutor' => 'CYB-210',
    ];

    public function roles(): JsonResponse
    {
        return response()->json(Role::query()->where('guard_name', 'web')->whereIn('name', self::SIGNUP_ROLES)->orderBy('name')->get(['id', 'name']));
    }

    public function register(Request $request): JsonResponse
    {
        $data = $request->validate([
            'name' => ['required', 'string', 'max:120'],
            'email' => ['required', 'email', 'max:190', 'unique:users,email'],
            'password' => ['required', 'string', 'min:10', 'confirmed'],
            'role' => ['required', 'string', Rule::in(self::SIGNUP_ROLES), Rule::exists('roles', 'name')->where('guard_name', 'web')],
        ]);

        $result = DB::transaction(function () use ($data) {
            abort_if(User::whereRaw('LOWER(TRIM(email)) = ?', [mb_strtolower(trim($data['email']))])->exists(), 422, 'An account already uses this email address. Sign in or contact the centre administrator.');
            $isAdminRequest = $data['role'] === 'administrator';
            $isStudentRequest = $data['role'] === 'Student';
            $student = $isStudentRequest ? Student::query()
                ->whereRaw('LOWER(TRIM(email)) = ?', [mb_strtolower(trim($data['email']))])
                ->whereRaw('LOWER(TRIM(name)) = ?', [mb_strtolower(trim($data['name']))])
                ->first() : null;
            abort_if($isStudentRequest && ! $student, 422, 'Your name and email must match your student registration exactly before you can request portal access.');
            abort_if($isStudentRequest && User::where('student_id', $student->id)->exists(), 422, 'A portal account is already linked to this student record.');
            if ($isAdminRequest) {
                Role::where('name', 'administrator')->where('guard_name', 'web')->lockForUpdate()->first();
                $adminCount = User::role('administrator')->count() + User::where('requested_admin', true)->count();
                abort_if($adminCount === 0, 422, 'The first administrator must be created from the server before staff can request administrator access.');
                abort_if($adminCount >= 2, 422, 'The platform already has its maximum of two administrator accounts.');
            }

            $user = User::create([
                'name' => $student?->name ?? $data['name'],
                'email' => $student?->email ?? $data['email'],
                'password' => Hash::make($data['password']),
                'requested_admin' => $isAdminRequest,
                'requested_student' => $isStudentRequest,
                'account_status' => ($isAdminRequest || $isStudentRequest) ? 'pending' : 'active',
            ]);

            if (! $isAdminRequest && ! $isStudentRequest) {
                $user->assignRole($data['role']);
                if ($courseCode = self::DEFAULT_TUTOR_COURSES[$data['role']] ?? null) {
                    $course = Course::where('code', $courseCode)->where('status', 'active')->first();
                    if ($course) $user->courses()->syncWithoutDetaching([$course->id]);
                }
                $token = $user->createToken('he-campus', ['*'], now()->addHours(12))->plainTextToken;
            } else {
                $token = null;
            }

            return compact('user', 'token', 'isAdminRequest', 'isStudentRequest');
        });

        if ($result['isAdminRequest'] || $result['isStudentRequest']) {
            $title = $result['isStudentRequest'] ? 'Student portal approval needed' : 'Administrator approval needed';
            $message = $result['user']->name . ($result['isStudentRequest'] ? ' requested student portal access.' : ' requested administrator access.');
            User::role('administrator')->where('account_status', 'active')->get()->each(
                fn (User $admin) => $admin->notify(new CentreDatabaseNotification([
                    'kind' => $result['isStudentRequest'] ? 'student_access_request' : 'admin_access_request',
                    'title' => $title, 'message' => $message, 'link' => 'staff',
                ])),
            );
        }

        return response()->json([
            'pending_approval' => $result['isAdminRequest'] || $result['isStudentRequest'],
            'message' => $result['isAdminRequest']
                ? 'Your administrator access request has been sent to the current administrator.'
                : ($result['isStudentRequest']
                    ? 'Your student portal request has been sent to the centre administrator for approval.'
                    : 'Your account is ready.'),
            'token' => $result['token'],
            'user' => $this->userPayload($result['user']),
        ], 201);
    }

    public function login(Request $request): JsonResponse
    {
        $credentials = $request->validate([
            'email' => ['required', 'email'],
            'password' => ['required', 'string'],
        ]);
        $user = User::whereRaw('LOWER(TRIM(email)) = ?', [mb_strtolower(trim($credentials['email']))])->first();

        if (! $user || ! Hash::check($credentials['password'], $user->password)) {
            return response()->json(['message' => 'The email or password is incorrect.'], 422);
        }
        if ($user->account_status !== 'active') {
            return response()->json(['message' => $user->account_status === 'rejected' ? 'This access request was declined. Contact the centre administrator.' : 'This account is pending administrator approval.'], 403);
        }
        if ($user->hasRole('Student')) {
            $student = Student::find($user->student_id);
            if (! $student || mb_strtolower(trim($user->name)) !== mb_strtolower(trim($student->name)) || mb_strtolower(trim($user->email)) !== mb_strtolower(trim((string) $student->email))) {
                return response()->json(['message' => 'This portal account no longer matches the name and email on the student register. Contact the centre administrator.'], 403);
            }
        }

        return response()->json([
            'token' => $user->createToken('he-campus', ['*'], now()->addHours(12))->plainTextToken,
            'user' => $this->userPayload($user),
        ]);
    }

    public function me(Request $request): JsonResponse
    {
        return response()->json($this->userPayload($request->user()));
    }

    public function logout(Request $request): JsonResponse
    {
        $request->user()->currentAccessToken()?->delete();

        return response()->json(['message' => 'Signed out.']);
    }

    private function userPayload(User $user): array
    {
        return [
            'id' => $user->id,
            'name' => $user->name,
            'email' => $user->email,
            'roles' => $user->getRoleNames()->values(),
            'pending_admin' => $user->requested_admin && $user->account_status === 'pending',
            'pending_student' => $user->requested_student && $user->account_status === 'pending',
            'student_id' => $user->student_id,
            'avatar_data' => $user->avatar_data,
            'preferences' => $user->preferences ?? ['theme' => 'light'],
        ];
    }
}
