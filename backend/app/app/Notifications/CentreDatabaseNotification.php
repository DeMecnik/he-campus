<?php

namespace App\Notifications;

use Illuminate\Bus\Queueable;
use Illuminate\Notifications\Notification;

class CentreDatabaseNotification extends Notification
{
    use Queueable;

    public function __construct(private readonly array $payload) {}

    public function via(object $notifiable): array
    {
        $settings = $notifiable->preferences['notifications'] ?? [];
        $category = match ($this->payload['kind'] ?? '') {
            'new_intake' => 'new_intakes',
            'course_intake' => 'course_updates',
            'course_assigned' => 'course_updates',
            'attendance_marked', 'student_checkin' => 'attendance',
            'progress_recorded' => 'progress',
            'assignment_published', 'assignment_submitted' => 'assignments',
            'payment_received' => 'payments',
            'finance_activity' => 'finance_updates',
            'student_access_request', 'admin_access_request', 'student_approved', 'admin_approved' => 'account_requests',
            default => null,
        };
        if ($category && array_key_exists($category, $settings) && ! $settings[$category]) {
            return [];
        }

        return ['database'];
    }

    public function toDatabase(object $notifiable): array
    {
        return $this->payload;
    }
}
