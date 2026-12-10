<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Course;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class CourseController extends Controller
{
    public function index(Request $request): JsonResponse
    {
        $query = Course::query()->where('status', 'active')->orderBy('name');
        if (! $request->user()->hasRole('administrator')) {
            $query->whereIn('id', $request->user()->courses()->select('courses.id'));
        }

        return response()->json(['data' => $query->get(['id', 'code', 'name', 'fee', 'duration_weeks'])]);
    }
}
