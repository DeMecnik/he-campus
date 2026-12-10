<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

class CourseAssignment extends Model
{
    protected $fillable = ['course_id', 'created_by', 'title', 'instructions', 'due_date', 'max_score'];

    protected function casts(): array
    {
        return ['due_date' => 'date', 'max_score' => 'decimal:2'];
    }

    public function course(): BelongsTo { return $this->belongsTo(Course::class); }
    public function creator(): BelongsTo { return $this->belongsTo(User::class, 'created_by'); }
    public function submissions(): HasMany { return $this->hasMany(AssignmentSubmission::class, 'assignment_id'); }
}
