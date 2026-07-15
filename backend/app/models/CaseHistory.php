<?php
namespace App\Models;

class CaseHistory
{
    private \PDO $db;

    public function __construct(\PDO $db)
    {
        $this->db = $db;
    }

    public function forIncident(int $incidentId): array
    {
        $stmt = $this->db->prepare(
            'SELECT h.*, u.full_name AS changed_by_name
             FROM case_status_history h
             LEFT JOIN users u ON h.changed_by = u.id
             WHERE h.incident_id = ? ORDER BY h.created_at ASC'
        );
        $stmt->execute([$incidentId]);
        return $stmt->fetchAll();
    }

    public function log(int $incidentId, ?string $oldStatus, string $newStatus, ?int $changedBy, ?string $remarks): int
    {
        $stmt = $this->db->prepare(
            'INSERT INTO case_status_history (incident_id, old_status, new_status, changed_by, remarks)
             VALUES (?, ?, ?, ?, ?)'
        );
        $stmt->execute([$incidentId, $oldStatus, $newStatus, $changedBy, $remarks]);
        return (int) $this->db->lastInsertId();
    }
}
