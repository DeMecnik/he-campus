<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class StudentProgress extends Model
{
    protected $fillable = ['student_id', 'course_id', 'staff_id', 'assessment_title', 'score', 'max_score', 'note', 'recorded_at'];

    protected function casts(): array
    {
        return ['recorded_at' => 'date', 'score' => 'decimal:2', 'max_score' => 'decimal:2'];
    }

    public function student(): BelongsTo { return $this->belongsTo(Student::class); }
    public function course(): BelongsTo { return $this->belongsTo(Course::class); }
    public function staff(): BelongsTo { return $this->belongsTo(User::class, 'staff_id'); }
}
