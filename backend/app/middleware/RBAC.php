<?php
namespace App\Middleware;

use App\Helpers\Response;

class RBAC
{
    private \PDO $db;
    private array $config;

    public function __construct(\PDO $db, array $config)
    {
        $this->db     = $db;
        $this->config = $config;
    }

    /**
     * Check that the authenticated user has one of the allowed roles.
     * Args format: ['police','admin']
     */
    public function handle(array $params, array $args): bool
    {
        $currentRole = $_SERVER['X_USER_ROLE'] ?? null;
        if (!$currentRole) {
            Response::error('Unauthorized', 401);
            return false;
        }

        if (!in_array($currentRole, $args, true)) {
            Response::error('Insufficient permissions', 403);
            return false;
        }

        return true;
    }
}
