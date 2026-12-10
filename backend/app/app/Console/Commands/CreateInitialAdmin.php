<?php

namespace App\Console\Commands;

use App\Models\User;
use Illuminate\Console\Command;
use Illuminate\Support\Facades\Hash;
use Spatie\Permission\Models\Role;

class CreateInitialAdmin extends Command
{
    protected $signature = 'hecampus:create-admin {name} {email}';
    protected $description = 'Create the first HE Campus administrator account';

    public function handle(): int
    {
        if (! filter_var($this->argument('email'), FILTER_VALIDATE_EMAIL) || User::where('email', $this->argument('email'))->exists()) {
            $this->error('Provide a valid email address that is not already in use.');
            return self::FAILURE;
        }
        if (User::role('administrator')->exists()) {
            $this->error('An administrator already exists. New administrator accounts must be approved in Staff & roles.');
            return self::FAILURE;
        }

        $password = $this->secret('Choose an administrator password (at least 10 characters)');
        if (! is_string($password) || strlen($password) < 10) {
            $this->error('The password must contain at least 10 characters.');
            return self::FAILURE;
        }
        if ($password !== $this->secret('Confirm the administrator password')) {
            $this->error('The passwords did not match.');
            return self::FAILURE;
        }

        $role = Role::findOrCreate('administrator', 'web');
        $admin = User::create([
            'name' => $this->argument('name'),
            'email' => $this->argument('email'),
            'password' => Hash::make($password),
            'account_status' => 'active',
        ]);
        $admin->assignRole($role);

        $this->info("Initial administrator created: {$admin->email}");
        return self::SUCCESS;
    }
}
