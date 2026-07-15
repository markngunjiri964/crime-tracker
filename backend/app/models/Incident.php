<?php
namespace App\Models;

class Incident
{
    private \PDO $db;

    public function __construct(\PDO $db)
    {
        $this->db = $db;
    }

    /** Generate next incident number: CRM-YYYY-XXXX */
    public function nextNumber(): string
    {
        $year  = date('Y');
        $stmt  = $this->db->prepare(
            "SELECT incident_number FROM incidents WHERE incident_number LIKE ? ORDER BY id DESC LIMIT 1"
        );
        $stmt->execute(["CRM-$year-%"]);
        $last  = $stmt->fetchColumn();

        if ($last) {
            $seq = (int) substr($last, -4) + 1;
        } else {
            $seq = 1;
        }
        return sprintf("CRM-%s-%04d", $year, $seq);
    }

    public function create(array $data): int
    {
        $number = $this->nextNumber();
        $stmt = $this->db->prepare(
            'INSERT INTO incidents
             (incident_number, category, description, date_of_incident, latitude, longitude,
              location_name, status, priority, is_anonymous, reported_by, station)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)'
        );
        $stmt->execute([
            $number,
            $data['category'],
            $data['description'],
            $data['date_of_incident'],
            $data['latitude']  ?? null,
            $data['longitude'] ?? null,
            $data['location_name'] ?? null,
            'pending',
            $data['priority'] ?? 'medium',
            $data['is_anonymous'] ?? 0,
            $data['reported_by'] ?? null,
            $data['station'] ?? null,
        ]);
        return (int) $this->db->lastInsertId();
    }

    public function findById(int $id): ?array
    {
        $stmt = $this->db->prepare(
            'SELECT i.*,
                    u.full_name AS reporter_name,
                    a.full_name AS assignee_name
             FROM incidents i
             LEFT JOIN users u ON i.reported_by = u.id
             LEFT JOIN users a ON i.assigned_to = a.id
             WHERE i.id = ?'
        );
        $stmt->execute([$id]);
        return $stmt->fetch() ?: null;
    }

    public function findByNumber(string $number): ?array
    {
        $stmt = $this->db->prepare(
            'SELECT i.*,
                    u.full_name AS reporter_name,
                    a.full_name AS assignee_name
             FROM incidents i
             LEFT JOIN users u ON i.reported_by = u.id
             LEFT JOIN users a ON i.assigned_to = a.id
             WHERE i.incident_number = ?'
        );
        $stmt->execute([$number]);
        return $stmt->fetch() ?: null;
    }

    public function index(int $page = 1, int $perPage = 20, array $filters = []): array
    {
        $where  = [];
        $params = [];

        if (!empty($filters['status'])) {
            $where[]  = 'i.status = ?';
            $params[] = $filters['status'];
        }
        if (!empty($filters['category'])) {
            $where[]  = 'i.category = ?';
            $params[] = $filters['category'];
        }
        if (!empty($filters['priority'])) {
            $where[]  = 'i.priority = ?';
            $params[] = $filters['priority'];
        }
        if (!empty($filters['search'])) {
            $where[]  = '(i.incident_number LIKE ? OR i.description LIKE ? OR i.location_name LIKE ?)';
            $like     = "%{$filters['search']}%";
            $params[] = $like;
            $params[] = $like;
            $params[] = $like;
        }
        // Citizen sees only their own reports
        if (!empty($filters['reported_by'])) {
            $where[]  = 'i.reported_by = ?';
            $params[] = $filters['reported_by'];
        }
        // Date range
        if (!empty($filters['date_from'])) {
            $where[]  = 'i.date_of_incident >= ?';
            $params[] = $filters['date_from'];
        }
        if (!empty($filters['date_to'])) {
            $where[]  = 'i.date_of_incident <= ?';
            $params[] = $filters['date_to'];
        }

        $whereSql = $where ? 'WHERE ' . implode(' AND ', $where) : '';

        $stmt = $this->db->prepare("SELECT COUNT(*) FROM incidents i $whereSql");
        $stmt->execute($params);
        $total = (int) $stmt->fetchColumn();

        $offset = ($page - 1) * $perPage;
        $stmt = $this->db->prepare(
            "SELECT i.*, u.full_name AS reporter_name, a.full_name AS assignee_name
             FROM incidents i
             LEFT JOIN users u ON i.reported_by = u.id
             LEFT JOIN users a ON i.assigned_to = a.id
             $whereSql
             ORDER BY i.created_at DESC
             LIMIT $perPage OFFSET $offset"
        );
        $stmt->execute($params);
        $items = $stmt->fetchAll();

        return ['items' => $items, 'total' => $total];
    }

    public function updateStatus(int $id, string $status, ?int $changedBy, ?string $remarks): bool
    {
        $old = $this->db->prepare("SELECT status FROM incidents WHERE id = ?");
        $old->execute([$id]);
        $oldStatus = $old->fetchColumn();

        $this->db->beginTransaction();
        try {
            $stmt = $this->db->prepare('UPDATE incidents SET status = ?, updated_at = NOW() WHERE id = ?');
            $stmt->execute([$status, $id]);

            $hist = $this->db->prepare(
                'INSERT INTO case_status_history (incident_id, old_status, new_status, changed_by, remarks) VALUES (?, ?, ?, ?, ?)'
            );
            $hist->execute([$id, $oldStatus, $status, $changedBy, $remarks]);

            $this->db->commit();
            return true;
        } catch (\Exception $e) {
            $this->db->rollBack();
            return false;
        }
    }

    public function assign(int $id, int $officerId, ?string $station): bool
    {
        $stmt = $this->db->prepare('UPDATE incidents SET assigned_to = ?, station = ?, status = "assigned", updated_at = NOW() WHERE id = ?');
        return $stmt->execute([$officerId, $station, $id]);
    }

    public function history(int $incidentId): array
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

    public function countByStatus(): array
    {
        $stmt = $this->db->query("SELECT status, COUNT(*) as cnt FROM incidents GROUP BY status");
        $out  = ['pending' => 0, 'investigating' => 0, 'assigned' => 0, 'resolved' => 0, 'closed' => 0];
        while ($row = $stmt->fetch()) $out[$row['status']] = (int) $row['cnt'];
        return $out;
    }

    public function countByCategory(): array
    {
        $stmt = $this->db->query("SELECT category, COUNT(*) as cnt FROM incidents GROUP BY category ORDER BY cnt DESC");
        $out  = [];
        while ($row = $stmt->fetch()) $out[$row['category']] = (int) $row['cnt'];
        return $out;
    }

    public function countByMonth(int $months = 6): array
    {
        $stmt = $this->db->prepare(
            "SELECT DATE_FORMAT(date_of_incident, '%Y-%m') AS month, COUNT(*) AS cnt
             FROM incidents
             WHERE date_of_incident >= DATE_SUB(NOW(), INTERVAL ? MONTH)
             GROUP BY month ORDER BY month"
        );
        $stmt->execute([$months]);
        return $stmt->fetchAll();
    }

    public function total(): int
    {
        return (int) $this->db->query("SELECT COUNT(*) FROM incidents")->fetchColumn();
    }

    public function recent(int $limit = 5): array
    {
        $stmt = $this->db->prepare(
            "SELECT i.incident_number, i.category, i.status, i.location_name, i.date_of_incident
             FROM incidents i ORDER BY i.created_at DESC LIMIT ?"
        );
        $stmt->execute([$limit]);
        return $stmt->fetchAll();
    }

    public function hotspotData(): array
    {
        $stmt = $this->db->query(
            "SELECT latitude, longitude, category, status, location_name, incident_number
             FROM incidents
             WHERE latitude IS NOT NULL AND longitude IS NOT NULL
             ORDER BY date_of_incident DESC
             LIMIT 500"
        );
        return $stmt->fetchAll();
    }
}
