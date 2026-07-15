<?php
namespace App\Models;

class Evidence
{
    private \PDO $db;

    public function __construct(\PDO $db)
    {
        $this->db = $db;
    }

    public function create(array $data): int
    {
        $stmt = $this->db->prepare(
            'INSERT INTO evidence (incident_id, file_path, file_name, file_type, file_size, uploaded_by)
             VALUES (?, ?, ?, ?, ?, ?)'
        );
        $stmt->execute([
            $data['incident_id'],
            $data['file_path'],
            $data['file_name'],
            $data['file_type'],
            $data['file_size'],
            $data['uploaded_by'] ?? null,
        ]);
        return (int) $this->db->lastInsertId();
    }

    public function findByIncident(int $incidentId): array
    {
        $stmt = $this->db->prepare(
            'SELECT e.*, u.full_name AS uploaded_by_name
             FROM evidence e
             LEFT JOIN users u ON e.uploaded_by = u.id
             WHERE e.incident_id = ? ORDER BY e.created_at ASC'
        );
        $stmt->execute([$incidentId]);
        return $stmt->fetchAll();
    }

    public function findById(int $id): ?array
    {
        $stmt = $this->db->prepare('SELECT * FROM evidence WHERE id = ?');
        $stmt->execute([$id]);
        return $stmt->fetch() ?: null;
    }

    public function delete(int $id): bool
    {
        $stmt = $this->db->prepare('DELETE FROM evidence WHERE id = ?');
        return $stmt->execute([$id]);
    }

    public function total(): int
    {
        return (int) $this->db->query("SELECT COUNT(*) FROM evidence")->fetchColumn();
    }
}
