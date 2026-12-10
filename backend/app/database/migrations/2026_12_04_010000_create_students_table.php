<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('students', function (Blueprint $table) {
            $table->id();
            $table->string('student_code')->unique();
            $table->string('name');
            $table->string('email')->nullable()->unique();
            $table->string('phone')->nullable();
            $table->string('course_interest')->nullable();
            $table->string('status')->default('active');
            $table->date('registered_at')->nullable();
            $table->timestamps();
            $table->index(['status', 'registered_at']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('students');
    }
};
