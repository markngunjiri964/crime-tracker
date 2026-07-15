<?php
namespace App\Models;

class AdminLog
{
    private \PDO $db;

    public function __construct(\PDO $db)
    {
        $this->db = $db;
    }

    public function create(array $data): int
    {
        $stmt = $this->db->prepare(
            'INSERT INTO admin_logs (user_id, action, target_type, target_id, details, ip_address)
             VALUES (?, ?, ?, ?, ?, ?)'
        );
        $stmt->execute([
            $data['user_id']     ?? null,
            $data['action'],
            $data['target_type'] ?? null,
            $data['target_id']   ?? null,
            isset($data['details']) ? json_encode($data['details']) : null,
            $data['ip_address']  ?? ($_SERVER['REMOTE_ADDR'] ?? '0.0.0.0'),
        ]);
        return (int) $this->db->lastInsertId();
    }

    public function all(int $page = 1, int $perPage = 50): array
    {
        $total = (int) $this->db->query("SELECT COUNT(*) FROM admin_logs")->fetchColumn();
        $offset = ($page - 1) * $perPage;
        $stmt = $this->db->prepare(
            "SELECT l.*, u.full_name AS user_name
             FROM admin_logs l
             LEFT JOIN users u ON l.user_id = u.id
             ORDER BY l.created_at DESC
             LIMIT $perPage OFFSET $offset"
        );
        $stmt->execute();
        return ['items' => $stmt->fetchAll(), 'total' => $total];
    }
}
