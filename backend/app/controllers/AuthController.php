<?php
namespace App\Controllers;

use App\Helpers\Response;
use App\Helpers\Validator;
use App\Models\User;

class AuthController
{
    private \PDO $db;
    private array $config;
    private User $userModel;

    public function __construct(\PDO $db, array $config)
    {
        $this->db        = $db;
        $this->config    = $config;
        $this->userModel = new User($db);
    }

    public function login(): void
    {
        $input = json_decode(file_get_contents('php://input'), true) ?: [];

        $v = new Validator();
        $v->required('email', $input['email'] ?? '', 'Email');
        $v->required('password', $input['password'] ?? '', 'Password');
        $v->required('role', $input['role'] ?? '', 'Role');
        $v->in('role', $input['role'] ?? '', ['citizen', 'police', 'admin']);
        if ($v->hasErrors()) { Response::error($v->firstError(), 422, $v->getErrors()); return; }

        $user = $this->userModel->findByEmail(trim($input['email']));
        if (!$user || !password_verify($input['password'], $user['password_hash'])) {
            Response::error('Invalid email or password', 401);
            return;
        }
        if ($user['role'] !== $input['role']) {
            Response::error("This account is not a {$input['role']} account. Please select the correct role.", 403);
            return;
        }
        if (!$user['is_active']) {
            Response::error('Your account has been deactivated. Contact an administrator.', 403);
            return;
        }

        $token = \App\Helpers\JWT::encode(
            ['sub' => $user['id'], 'role' => $user['role'], 'admin_type' => $user['admin_type'] ?? null],
            $this->config['jwt_secret'],
            $this->config['jwt_expiry']
        );

        Response::success([
            'token' => $token,
            'user'  => [
                'id'       => $user['id'],
                'name'     => $user['full_name'],
                'email'    => $user['email'],
                'role'     => $user['role'],
                'admin_type' => $user['admin_type'] ?? null,
                'id_number'=> $user['id_number'],
                'phone'    => $user['phone'],
                'station'  => $user['station'],
            ],
        ], 'Login successful');
    }

    public function register(): void
    {
        $input = json_decode(file_get_contents('php://input'), true) ?: [];

        $v = new Validator();
        $v->required('id_number', $input['id_number'] ?? '', 'ID Number');
        $v->idNumber('id_number', $input['id_number'] ?? '');
        $v->required('full_name', $input['full_name'] ?? '', 'Full Name');
        $v->string('full_name', $input['full_name'] ?? '', 2, 120);
        $v->required('email', $input['email'] ?? '', 'Email');
        $v->email('email', $input['email'] ?? '');
        $v->required('password', $input['password'] ?? '', 'Password');
        $v->string('password', $input['password'] ?? '', 8, 100);
        $v->phone('phone', $input['phone'] ?? '');
        if ($v->hasErrors()) { Response::error($v->firstError(), 422, $v->getErrors()); return; }

        // Check duplicates
        if ($this->userModel->findByEmail(trim($input['email']))) {
            Response::error('An account with this email already exists', 409);
            return;
        }
        if ($this->userModel->findByIdNumber(trim($input['id_number']))) {
            Response::error('An account with this ID number already exists', 409);
            return;
        }

        $id = $this->userModel->create([
            'id_number'     => trim($input['id_number']),
            'full_name'     => trim($input['full_name']),
            'email'         => trim(strtolower($input['email'])),
            'phone'         => $input['phone'] ?? null,
            'password_hash' => password_hash($input['password'], PASSWORD_ARGON2ID),
            'role'          => 'citizen',
        ]);

        $token = \App\Helpers\JWT::encode(
            ['sub' => $id, 'role' => 'citizen'],
            $this->config['jwt_secret'],
            $this->config['jwt_expiry']
        );

        Response::success([
            'token' => $token,
            'user'  => [
                'id'       => $id,
                'name'     => trim($input['full_name']),
                'email'    => trim(strtolower($input['email'])),
                'role'     => 'citizen',
                'id_number'=> trim($input['id_number']),
            ],
        ], 'Registration successful', 201);
    }

    public function refresh(): void
    {
        $input = json_decode(file_get_contents('php://input'), true) ?: [];
        if (empty($input['token'])) {
            Response::error('Refresh token required', 400);
            return;
        }

        $data = \App\Helpers\JWT::decode($input['token'], $this->config['jwt_secret']);
        if (!$data || !isset($data['sub'])) {
            Response::error('Invalid or expired refresh token', 401);
            return;
        }

        $user = $this->userModel->findById((int) $data['sub']);
        if (!$user) { Response::error('User not found', 401); return; }

        $token = \App\Helpers\JWT::encode(
            ['sub' => $user['id'], 'role' => $user['role']],
            $this->config['jwt_secret'],
            $this->config['jwt_expiry']
        );

        Response::success(['token' => $token, 'user' => $user], 'Token refreshed');
    }

    public function profile(): void
    {
        $userId = $_SERVER['X_USER_ID'];
        $user   = $this->userModel->findById($userId);
        if (!$user) { Response::error('User not found', 404); return; }
        Response::success($user);
    }

    public function updateProfile(): void
    {
        $userId = $_SERVER['X_USER_ID'];
        $input  = json_decode(file_get_contents('php://input'), true) ?: [];

        $v = new Validator();
        $v->string('full_name', $input['full_name'] ?? '', 2, 120, 'Name');
        $v->email('email', $input['email'] ?? '');
        $v->phone('phone', $input['phone'] ?? '');
        if ($v->hasErrors()) { Response::error($v->firstError(), 422, $v->getErrors()); return; }

        $this->userModel->updateProfile($userId, $input);

        // Handle password change
        if (!empty($input['password']) && strlen($input['password']) >= 8) {
            $hash = password_hash($input['password'], PASSWORD_ARGON2ID);
            $this->userModel->updatePassword($userId, $hash);
        }

        Response::success($this->userModel->findById($userId), 'Profile updated');
    }
}
