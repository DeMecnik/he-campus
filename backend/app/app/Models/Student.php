<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\Relations\HasOne;

class Student extends Model
{
    use HasFactory;

    protected $fillable = [
        'student_code', 'name', 'email', 'phone', 'course_interest', 'status', 'registered_at',
        'date_of_birth', 'gender', 'address', 'guardian_name', 'guardian_phone',
    ];

    protected function casts(): array
    {
        return ['registered_at' => 'date', 'date_of_birth' => 'date'];
    }

    public function enrollments(): HasMany
    {
        return $this->hasMany(Enrollment::class);
    }

    public function payments(): HasMany
    {
        return $this->hasMany(Payment::class);
    }

    public function progressEntries(): HasMany
    {
        return $this->hasMany(StudentProgress::class);
    }

    public function portalAccount(): HasOne
    {
        return $this->hasOne(User::class);
    }
}
