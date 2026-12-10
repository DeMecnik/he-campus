<?php

namespace App\Console\Commands;

use App\Models\User;
use Illuminate\Console\Command;
use Illuminate\Support\Facades\Hash;
use Spatie\Permission\Models\Role;

class BootstrapAdminFromEnvironment extends Command
{
    protected $signature = 'hecampus:bootstrap-admin';
    protected $description = 'Create the first administrator from temporary deployment secrets, when configured';

    public function handle(): int
    {
        $name = trim((string) env('HE_BOOTSTRAP_ADMIN_NAME'));
        $email = trim((string) env('HE_BOOTSTRAP_ADMIN_EMAIL'));
        $password = (string) env('HE_BOOTSTRAP_ADMIN_PASSWORD');
        $configured = [$name !== '', $email !== '', $password !== ''];

        if (! in_array(true, $configured, true)) {
            return self::SUCCESS;
        }

        if (in_array(false, $configured, true) || ! filter_var($email, FILTER_VALIDATE_EMAIL) || strlen($password) < 10) {
            $this->error('Set all three bootstrap administrator variables; use a valid email and a password of at least 10 characters.');
            return self::FAILURE;
        }

        if (User::role('administrator')->exists()) {
            return self::SUCCESS;
        }

        if (User::whereRaw('LOWER(TRIM(email)) = ?', [mb_strtolower($email)])->exists()) {
            $this->error('The bootstrap administrator email already belongs to another account.');
            return self::FAILURE;
        }

        $role = Role::findOrCreate('administrator', 'web');
        $admin = User::create([
            'name' => $name,
            'email' => $email,
            'password' => Hash::make($password),
            'account_status' => 'active',
        ]);
        $admin->assignRole($role);

        $this->info('Initial administrator created. Remove the HE_BOOTSTRAP_ADMIN_* variables from the host now.');

        return self::SUCCESS;
    }
}
