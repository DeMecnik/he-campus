<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class AssignmentSubmission extends Model
{
    protected $fillable = ['assignment_id', 'student_id', 'submission_text', 'submitted_at', 'score', 'feedback'];

    protected function casts(): array
    {
        return ['submitted_at' => 'datetime', 'score' => 'decimal:2'];
    }

    public function assignment(): BelongsTo { return $this->belongsTo(CourseAssignment::class, 'assignment_id'); }
    public function student(): BelongsTo { return $this->belongsTo(Student::class); }
}
