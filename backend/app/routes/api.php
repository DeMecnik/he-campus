<?php

use App\Http\Controllers\Api\AttendanceController;
use App\Http\Controllers\Api\CourseAssignmentController;
use App\Http\Controllers\Api\AuthController;
use App\Http\Controllers\Api\CourseController;
use App\Http\Controllers\Api\DashboardController;
use App\Http\Controllers\Api\FinanceController;
use App\Http\Controllers\Api\NotificationController;
use App\Http\Controllers\Api\PublicContactController;
use App\Http\Controllers\Api\ProgressController;
use App\Http\Controllers\Api\StaffController;
use App\Http\Controllers\Api\SettingsController;
use App\Http\Controllers\Api\StudentController;
use App\Http\Controllers\Api\StudentPortalController;
use Illuminate\Support\Facades\Route;

Route::get('/auth/roles', [AuthController::class, 'roles']);
Route::post('/auth/register', [AuthController::class, 'register'])->middleware('throttle:10,1');
Route::post('/auth/login', [AuthController::class, 'login'])->middleware('throttle:10,1');
Route::post('/contact', [PublicContactController::class, 'store'])->middleware('throttle:5,1');

Route::middleware('auth:sanctum')->group(function () {
    Route::get('/user', [AuthController::class, 'me']);
    Route::post('/auth/logout', [AuthController::class, 'logout']);
    Route::get('/notifications', [NotificationController::class, 'index']);
    Route::post('/notifications/read-all', [NotificationController::class, 'readAll']);
    Route::post('/notifications/{notification}/read', [NotificationController::class, 'read']);
    Route::patch('/settings', [SettingsController::class, 'update']);
    Route::patch('/settings/theme', [SettingsController::class, 'updateTheme']);
    Route::get('/dashboard', DashboardController::class);

    Route::middleware('role:administrator,Web Development Tutor,Computer Basics Tutor,Graphic Design Tutor,Data Analytics Tutor,Computer Hardware Tutor,Networking Tutor,Cybersecurity Tutor')->group(function () {
        Route::get('/courses', [CourseController::class, 'index']);
        Route::get('/students', [StudentController::class, 'index']);
        Route::get('/progress', [ProgressController::class, 'index']);
        Route::post('/progress', [ProgressController::class, 'store']);
        Route::get('/attendance', [AttendanceController::class, 'index']);
        Route::post('/attendance', [AttendanceController::class, 'store']);
        Route::get('/assignments', [CourseAssignmentController::class, 'index']);
        Route::post('/assignments', [CourseAssignmentController::class, 'store']);
        Route::patch('/assignments/{assignment}/submissions/{submission}', [CourseAssignmentController::class, 'grade']);
    });

    Route::middleware('role:Student')->prefix('student')->group(function () {
        Route::get('/portal', [StudentPortalController::class, 'index']);
        Route::post('/attendance/{enrollment}', [StudentPortalController::class, 'checkIn']);
        Route::post('/assignments/{assignment}/submit', [StudentPortalController::class, 'submitAssignment']);
    });

    Route::middleware('role:administrator')->group(function () {
        Route::post('/students', [StudentController::class, 'store']);
        Route::get('/staff', [StaffController::class, 'index']);
        Route::patch('/staff/{user}/roles', [StaffController::class, 'updateRoles']);
        Route::post('/staff/{user}/approve-admin', [StaffController::class, 'approveAdmin']);
        Route::post('/staff/{user}/approve-student', [StaffController::class, 'approveStudent']);
        Route::post('/staff/{user}/reject-student', [StaffController::class, 'rejectStudent']);
    });

    Route::middleware('role:administrator,Finance Officer')->group(function () {
        Route::get('/finance', [FinanceController::class, 'index']);
        Route::post('/finance/transactions', [FinanceController::class, 'store']);
        Route::post('/finance/enrollments/{enrollment}/payments', [FinanceController::class, 'storeEnrollmentPayment']);
    });
});
