<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\User;
use App\Notifications\CentreDatabaseNotification;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class PublicContactController extends Controller
{
    public function store(Request $request): JsonResponse
    {
        $data = $request->validate([
            'name' => ['required', 'string', 'max:120'],
            'email' => ['required', 'email', 'max:190'],
            'topic' => ['required', 'string', 'in:Course information,Fees and enrolment,Student support,Other'],
            'message' => ['required', 'string', 'min:10', 'max:2000'],
        ]);

        User::role('administrator')->where('account_status', 'active')->get()->each(
            fn (User $admin) => $admin->notify(new CentreDatabaseNotification([
                'kind' => 'contact_message',
                'title' => 'Website enquiry: ' . $data['topic'],
                'message' => $data['name'] . ' (' . $data['email'] . '): ' . $data['message'],
                'link' => 'dashboard',
            ])),
        );

        return response()->json(['message' => 'Your enquiry has been sent to the HOPE EMPIRE INTL administrators.'], 202);
    }
}
