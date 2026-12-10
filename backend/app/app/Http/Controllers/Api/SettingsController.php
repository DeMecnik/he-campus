<?php

namespace App\Http\Controllers\Api;

use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class SettingsController
{
    public function updateTheme(Request $request): JsonResponse
    {
        $data = $request->validate(['theme' => ['required', 'in:light,dark']]);
        $user = $request->user();
        $preferences = $user->preferences ?? [];
        $preferences['theme'] = $data['theme'];
        $user->forceFill(['preferences' => $preferences])->save();

        return response()->json(['data' => [
            'id' => $user->id, 'name' => $user->name, 'email' => $user->email,
            'roles' => $user->getRoleNames()->values(), 'student_id' => $user->student_id,
            'avatar_data' => $user->avatar_data, 'preferences' => $user->preferences,
        ]]);
    }

    public function update(Request $request): JsonResponse
    {
        $data = $request->validate([
            'name' => ['required', 'string', 'max:120'],
            'theme' => ['required', 'in:light,dark'],
            'avatar_data' => ['nullable', 'string', 'max:1800000', 'regex:/^data:image\\/(png|jpeg|webp);base64,/'],
            'notifications' => ['required', 'array'],
            'notifications.new_intakes' => ['required', 'boolean'],
            'notifications.course_updates' => ['required', 'boolean'],
            'notifications.attendance' => ['required', 'boolean'],
            'notifications.progress' => ['required', 'boolean'],
            'notifications.assignments' => ['required', 'boolean'],
            'notifications.payments' => ['required', 'boolean'],
            'notifications.finance_updates' => ['required', 'boolean'],
            'notifications.account_requests' => ['required', 'boolean'],
        ]);

        $user = $request->user();
        if ($user->hasRole('Student')) {
            abort_if(mb_strtolower(trim($data['name'])) !== mb_strtolower(trim($user->name)), 422, 'Student portal names are locked to the admin student register.');
        }
        $preferences = $user->preferences ?? [];
        $preferences['theme'] = $data['theme'];
        $preferences['notifications'] = $data['notifications'];
        $user->forceFill([
            'name' => $data['name'],
            'avatar_data' => $data['avatar_data'] ?? null,
            'preferences' => $preferences,
        ])->save();

        return response()->json(['data' => [
            'id' => $user->id, 'name' => $user->name, 'email' => $user->email,
            'roles' => $user->getRoleNames()->values(), 'student_id' => $user->student_id,
            'avatar_data' => $user->avatar_data, 'preferences' => $user->preferences,
        ], 'message' => 'Settings saved.']);
    }
}
