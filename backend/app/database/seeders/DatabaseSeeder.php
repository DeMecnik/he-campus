<?php

namespace Database\Seeders;

use App\Models\Course;
use Illuminate\Database\Seeder;
use Spatie\Permission\Models\Role;

class DatabaseSeeder extends Seeder
{
    public function run(): void
    {
        foreach ([
            ['code' => 'ICT-101', 'name' => 'Computer Fundamentals', 'duration_weeks' => 6, 'fee' => 85000],
            ['code' => 'WEB-201', 'name' => 'Web Development', 'duration_weeks' => 12, 'fee' => 180000],
            ['code' => 'GFX-110', 'name' => 'Graphic Design', 'duration_weeks' => 10, 'fee' => 145000],
            ['code' => 'DATA-220', 'name' => 'Data Analytics', 'duration_weeks' => 12, 'fee' => 210000],
            ['code' => 'HW-105', 'name' => 'Computer Hardware', 'duration_weeks' => 8, 'fee' => 120000],
            ['code' => 'NET-205', 'name' => 'Networking Essentials', 'duration_weeks' => 10, 'fee' => 165000],
            ['code' => 'CYB-210', 'name' => 'Cybersecurity Foundations', 'duration_weeks' => 12, 'fee' => 195000],
        ] as $course) {
            Course::firstOrCreate(['code' => $course['code']], $course);
        }

        foreach ([
            'administrator', 'Web Development Tutor', 'Computer Basics Tutor',
            'Graphic Design Tutor', 'Data Analytics Tutor', 'Computer Hardware Tutor',
            'Networking Tutor', 'Cybersecurity Tutor', 'Finance Officer', 'Student',
        ] as $role) {
            Role::findOrCreate($role, 'web');
        }
    }
}
