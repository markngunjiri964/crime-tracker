<?php
namespace App\Models;

class User
{
    private \PDO $db;

    public function __construct(\PDO $db)
    {
        $this->db = $db;
    }

    public function findById(int $id): ?array
    {
        $stmt = $this->db->prepare('SELECT id, id_number, full_name, email, phone, role, admin_type, station, is_active, created_at FROM users WHERE id = ?');
        $stmt->execute([$id]);
        return $stmt->fetch() ?: null;
    }

    public function findByEmail(string $email): ?array
    {
        $stmt = $this->db->prepare('SELECT * FROM users WHERE email = ?');
        $stmt->execute([$email]);
        return $stmt->fetch() ?: null;
    }

    public function findByIdNumber(string $idNumber): ?array
    {
        $stmt = $this->db->prepare('SELECT * FROM users WHERE id_number = ?');
        $stmt->execute([$idNumber]);
        return $stmt->fetch() ?: null;
    }

    public function create(array $data): int
    {
        $stmt = $this->db->prepare(
            'INSERT INTO users (id_number, full_name, email, phone, password_hash, role, admin_type, station)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?)'
        );
        $stmt->execute([
            $data['id_number'],
            $data['full_name'],
            $data['email'],
            $data['phone'] ?? null,
            $data['password_hash'],
            $data['role'] ?? 'citizen',
            $data['admin_type'] ?? null,
            $data['station'] ?? null,
        ]);
        return (int) $this->db->lastInsertId();
    }

    public function updateProfile(int $id, array $data): bool
    {
        $fields = [];
        $values = [];
        foreach (['full_name', 'email', 'phone'] as $f) {
            if (isset($data[$f])) {
                $fields[] = "$f = ?";
                $values[] = $data[$f];
            }
        }
        if (empty($fields)) return false;
        $values[] = $id;
        $stmt = $this->db->prepare("UPDATE users SET " . implode(', ', $fields) . " WHERE id = ?");
        return $stmt->execute($values);
    }

    public function updatePassword(int $id, string $hash): bool
    {
        $stmt = $this->db->prepare('UPDATE users SET password_hash = ? WHERE id = ?');
        return $stmt->execute([$hash, $id]);
    }

    public function all(int $page = 1, int $perPage = 20, string $search = '', string $role = ''): array
    {
        $where  = [];
        $params = [];

        if ($search) {
            $where[]  = '(full_name LIKE ? OR email LIKE ? OR id_number LIKE ?)';
            $like     = "%$search%";
            $params[] = $like;
            $params[] = $like;
            $params[] = $like;
        }
        if ($role) {
            $where[]  = 'role = ?';
            $params[] = $role;
        }

        $whereSql = $where ? 'WHERE ' . implode(' AND ', $where) : '';

        // Total
        $stmt = $this->db->prepare("SELECT COUNT(*) FROM users $whereSql");
        $stmt->execute($params);
        $total = (int) $stmt->fetchColumn();

        // Page
        $offset = ($page - 1) * $perPage;
        $stmt = $this->db->prepare(
            "SELECT id, id_number, full_name, email, phone, role, admin_type, station, is_active, created_at
             FROM users $whereSql ORDER BY created_at DESC LIMIT $perPage OFFSET $offset"
        );
        $stmt->execute($params);
        $items = $stmt->fetchAll();

        return ['items' => $items, 'total' => $total];
    }

    public function updateStatus(int $id, int $isActive): bool
    {
        $stmt = $this->db->prepare('UPDATE users SET is_active = ? WHERE id = ?');
        return $stmt->execute([$isActive, $id]);
    }

    public function countByRole(): array
    {
        $stmt = $this->db->query("SELECT role, COUNT(*) as cnt FROM users GROUP BY role");
        $out  = ['citizen' => 0, 'police' => 0, 'admin' => 0];
        while ($row = $stmt->fetch()) $out[$row['role']] = (int) $row['cnt'];
        return $out;
    }

    public function total(): int
    {
        return (int) $this->db->query("SELECT COUNT(*) FROM users")->fetchColumn();
    }
}
