<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Http\Controllers\Api\AuthController;
use App\Models\User;
use App\Models\Student;
use App\Notifications\CentreDatabaseNotification;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Spatie\Permission\Models\Role;

class StaffController extends Controller
{
    public function index(): JsonResponse
    {
        $staff = User::where(function ($query) {
                $query->where('account_status', 'active')->orWhere('requested_admin', true)->orWhere('requested_student', true);
            })->whereDoesntHave('roles', fn ($query) => $query->where('name', 'Student'))
            ->with(['roles:id,name', 'courses:id,name'])
            ->orderBy('name')->get()
            ->map(fn (User $user) => [
                'id' => $user->id,
                'name' => $user->name,
                'email' => $user->email,
                'roles' => $user->getRoleNames()->values(),
                'courses' => $user->courses->map(fn ($course) => ['id' => $course->id, 'name' => $course->name]),
                'account_status' => $user->account_status,
                'requested_admin' => (bool) $user->requested_admin,
                'requested_student' => (bool) $user->requested_student,
                'created_at' => $user->created_at?->toDateString(),
            ]);

        return response()->json([
            'data' => $staff,
            'roles' => Role::where('guard_name', 'web')->whereIn('name', AuthController::STAFF_ROLES)->orderBy('name')->get(['id', 'name']),
            'administrator_count' => User::role('administrator')->count(),
            'pending_admin_count' => User::where('requested_admin', true)->count(),
            'administrator_slots_used' => User::role('administrator')->count() + User::where('requested_admin', true)->count(),
            'administrator_limit' => 2,
        ]);
    }

    public function updateRoles(Request $request, User $user): JsonResponse
    {
        abort_unless($user->account_status === 'active' && ! $user->requested_student, 422, 'Approve an account request before assigning its roles.');
        $data = $request->validate([
            'role_ids' => ['required', 'array', 'min:1'],
            'role_ids.*' => ['integer', 'exists:roles,id'],
            'course_ids' => ['present', 'array'],
            'course_ids.*' => ['integer', 'exists:courses,id'],
        ]);
        $roles = Role::whereIn('id', $data['role_ids'])->where('guard_name', 'web')->get();
        abort_if($roles->count() !== count(array_unique($data['role_ids'])), 422, 'Choose valid staff roles.');
        abort_if($roles->contains('name', 'Student'), 422, 'Student portal access must be approved from the student access request.');

        DB::transaction(function () use ($user, $roles, $data) {
            if ($roles->contains('name', 'administrator') && ! $user->hasRole('administrator')) {
                Role::where('name', 'administrator')->where('guard_name', 'web')->lockForUpdate()->first();
                $adminCount = User::role('administrator')->count() + User::where('requested_admin', true)->where('id', '!=', $user->id)->count();
                abort_if($adminCount >= 2, 422, 'The platform already has its maximum of two administrator accounts.');
            }
            $user->syncRoles($roles);
            $user->courses()->sync($data['course_ids']);
            if ($roles->contains('name', 'administrator')) {
                $user->forceFill(['requested_admin' => false, 'account_status' => 'active'])->save();
            }
        });
        if ($roles->contains(fn (Role $role) => str_ends_with($role->name, 'Tutor')) && count($data['course_ids']) > 0) {
            $courseNames = $user->courses()->whereIn('courses.id', $data['course_ids'])->pluck('courses.name')->implode(', ');
            $user->notify(new CentreDatabaseNotification([
                'kind' => 'course_assigned', 'title' => 'Teaching courses updated',
                'message' => 'Your teaching workspace now includes: ' . $courseNames . '.', 'link' => 'dashboard',
            ]));
        }

        return response()->json(['message' => 'Staff roles and course assignments updated.']);
    }

    public function approveAdmin(User $user): JsonResponse
    {
        abort_unless($user->requested_admin && $user->account_status === 'pending', 404, 'No pending administrator request was found.');

        DB::transaction(function () use ($user) {
            Role::where('name', 'administrator')->where('guard_name', 'web')->lockForUpdate()->first();
            abort_if(User::role('administrator')->count() >= 2, 422, 'The platform already has its maximum of two administrator accounts.');
            $role = Role::findOrCreate('administrator', 'web');
            $user->assignRole($role);
            $user->forceFill(['requested_admin' => false, 'account_status' => 'active'])->save();
        });
        $user->notify(new CentreDatabaseNotification([
            'kind' => 'admin_approved', 'title' => 'Administrator access approved',
            'message' => 'Your HE Campus administrator access is ready. You can now sign in.', 'link' => 'dashboard',
        ]));

        return response()->json(['message' => 'Administrator access approved.']);
    }

    public function approveStudent(User $user): JsonResponse
    {
        abort_unless($user->requested_student && $user->account_status === 'pending', 404, 'No pending student portal request was found.');
        $student = Student::query()
            ->whereRaw('LOWER(TRIM(email)) = ?', [mb_strtolower(trim($user->email))])
            ->whereRaw('LOWER(TRIM(name)) = ?', [mb_strtolower(trim($user->name))])
            ->firstOrFail();
        abort_if(User::where('student_id', $student->id)->exists(), 422, 'This student already has a linked portal account.');

        $role = Role::findOrCreate('Student', 'web');
        $user->assignRole($role);
        $user->forceFill(['student_id' => $student->id, 'requested_student' => false, 'account_status' => 'active'])->save();
        $user->notify(new CentreDatabaseNotification([
            'kind' => 'student_approved', 'title' => 'Student portal approved',
            'message' => 'Your HE Campus student portal is ready. You can now sign in.', 'link' => 'dashboard',
        ]));

        return response()->json(['message' => 'Student portal access approved and linked to the registered learner.']);
    }

    public function rejectStudent(User $user): JsonResponse
    {
        abort_unless($user->requested_student && $user->account_status === 'pending', 404, 'No pending student portal request was found.');
        $user->forceFill(['requested_student' => false, 'account_status' => 'rejected'])->save();

        return response()->json(['message' => 'Student portal request declined.']);
    }
}
