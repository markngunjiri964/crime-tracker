<?php
namespace App\Middleware;

use App\Helpers\Response;

class RateLimiter
{
    private \PDO $db;
    private array $config;

    public function __construct(\PDO $db, array $config)
    {
        $this->db     = $db;
        $this->config = $config;
    }

    /**
     * Simple IP-based rate limiter.
     * Args: [max_requests] — defaults to config value.
     */
    public function handle(array $params, array $args): bool
    {
        $ip        = $_SERVER['REMOTE_ADDR'] ?? '0.0.0.0';
        $endpoint  = $_SERVER['REQUEST_URI'] ?? '/';
        $maxHits   = (int) ($args[0] ?? $this->config['rate_limit_api']);
        $window    = $this->config['rate_limit_window'];

        // Cleanup old entries periodically
        $this->db->exec("DELETE FROM rate_limits WHERE window_start < DATE_SUB(NOW(), INTERVAL $window SECOND)");

        // Check current count
        $stmt = $this->db->prepare(
            'SELECT hit_count FROM rate_limits WHERE ip_address = ? AND endpoint = ? AND window_start >= DATE_SUB(NOW(), INTERVAL ? SECOND) LIMIT 1'
        );
        $stmt->execute([$ip, $endpoint, $window]);
        $row = $stmt->fetch();

        if ($row && (int) $row['hit_count'] >= $maxHits) {
            Response::error('Rate limit exceeded. Please try again later.', 429);
            return false;
        }

        if ($row) {
            $stmt = $this->db->prepare(
                'UPDATE rate_limits SET hit_count = hit_count + 1 WHERE ip_address = ? AND endpoint = ? AND window_start >= DATE_SUB(NOW(), INTERVAL ? SECOND)'
            );
            $stmt->execute([$ip, $endpoint, $window]);
        } else {
            $stmt = $this->db->prepare(
                'INSERT INTO rate_limits (ip_address, endpoint, hit_count, window_start) VALUES (?, ?, 1, NOW())'
            );
            $stmt->execute([$ip, $endpoint]);
        }

        return true;
    }
}
