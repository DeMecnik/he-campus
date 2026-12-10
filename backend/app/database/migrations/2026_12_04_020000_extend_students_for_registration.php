<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('students', function (Blueprint $table) {
            $table->date('date_of_birth')->nullable();
            $table->string('gender')->nullable();
            $table->text('address')->nullable();
            $table->string('guardian_name')->nullable();
            $table->string('guardian_phone')->nullable();
        });

        Schema::table('users', function (Blueprint $table) {
            $table->boolean('requested_admin')->default(false);
            $table->string('account_status')->default('active');
        });
    }

    public function down(): void
    {
        Schema::table('users', function (Blueprint $table) {
            $table->dropColumn(['requested_admin', 'account_status']);
        });
        Schema::table('students', function (Blueprint $table) {
            $table->dropColumn(['date_of_birth', 'gender', 'address', 'guardian_name', 'guardian_phone']);
        });
    }
};
