<?php
namespace App\Middleware;

use App\Helpers\Response;
use App\Helpers\JWT;

class Auth
{
    private \PDO $db;
    private array $config;

    public function __construct(\PDO $db, array $config)
    {
        $this->db     = $db;
        $this->config = $config;
    }

    /**
     * Validate JWT from Authorization header.
     * Sets X_USER_ID server var for downstream use.
     */
    public function handle(array $params, array $args): bool
    {
        $header = $_SERVER['HTTP_AUTHORIZATION'] ?? '';
        if (!str_starts_with($header, 'Bearer ')) {
            Response::error('Missing or invalid Authorization header', 401);
            return false;
        }

        $token = substr($header, 7);
        $data  = JWT::decode($token, $this->config['jwt_secret']);
        if (!$data || !isset($data['sub'])) {
            Response::error('Invalid or expired token', 401);
            return false;
        }

        // Verify user still exists and is active
        $stmt = $this->db->prepare('SELECT id, is_active, role, admin_type FROM users WHERE id = ?');
        $stmt->execute([(int) $data['sub']]);
        $user = $stmt->fetch();

        if (!$user) {
            Response::error('User not found', 401);
            return false;
        }
        if (!$user['is_active']) {
            Response::error('Account is deactivated', 403);
            return false;
        }

        // Store user info for controllers
        $_SERVER['X_USER_ID']   = (int) $user['id'];
        $_SERVER['X_USER_ROLE'] = $user['role'];
        $_SERVER['X_USER_ADMIN_TYPE'] = $user['admin_type'] ?? null;

        return true;
    }
}
