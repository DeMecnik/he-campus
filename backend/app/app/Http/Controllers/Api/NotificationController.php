<?php

namespace App\Http\Controllers\Api;

use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class NotificationController
{
    public function index(Request $request): JsonResponse
    {
        $user = $request->user();
        return response()->json([
            'unread_count' => $user->unreadNotifications()->count(),
            'data' => $user->notifications()->latest()->limit(30)->get()->map(fn ($item) => [
                'id' => $item->id,
                'kind' => $item->data['kind'] ?? 'system',
                'title' => $item->data['title'] ?? 'HE Campus update',
                'message' => $item->data['message'] ?? '',
                'link' => $item->data['link'] ?? 'dashboard',
                'read_at' => $item->read_at?->toIso8601String(),
                'created_at' => $item->created_at?->toIso8601String(),
            ])->values(),
        ]);
    }

    public function read(Request $request, string $notification): JsonResponse
    {
        $item = $request->user()->notifications()->whereKey($notification)->firstOrFail();
        $item->markAsRead();
        return response()->json(['message' => 'Notification marked as read.']);
    }

    public function readAll(Request $request): JsonResponse
    {
        $request->user()->unreadNotifications()->update(['read_at' => now()]);
        return response()->json(['message' => 'Notifications marked as read.']);
    }
}
