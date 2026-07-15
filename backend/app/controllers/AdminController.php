<?php
namespace App\Controllers;

use App\Helpers\Response;
use App\Models\Incident;
use App\Models\User;
use App\Models\AdminLog;

class AdminController
{
    private \PDO $db;
    private array $config;

    public function __construct(\PDO $db, array $config)
    {
        $this->db     = $db;
        $this->config = $config;
    }

    public function dashboard(): void
    {
        $incidentModel = new Incident($this->db);
        $userModel     = new User($this->db);

        Response::success([
            'incidents' => [
                'total'  => $incidentModel->total(),
                'by_status'   => $incidentModel->countByStatus(),
                'by_category' => $incidentModel->countByCategory(),
            ],
            'users' => [
                'total' => $userModel->total(),
                'by_role' => $userModel->countByRole(),
            ],
            'recent_incidents' => $incidentModel->recent(10),
            'hotspots'         => $incidentModel->hotspotData(),
        ]);
    }

    public function incidents(): void
    {
        $page    = max(1, (int) ($_GET['page'] ?? 1));
        $perPage = min(100, max(1, (int) ($_GET['per_page'] ?? 20)));

        $filters = [
            'status'   => $_GET['status']   ?? '',
            'category' => $_GET['category'] ?? '',
            'priority' => $_GET['priority'] ?? '',
            'search'   => $_GET['search']   ?? '',
            'date_from'=> $_GET['date_from']?? '',
            'date_to'  => $_GET['date_to']  ?? '',
        ];

        $result = (new Incident($this->db))->index($page, $perPage, $filters);
        Response::paginated($result['items'], $result['total'], $page, $perPage);
    }

    public function users(): void
    {
        $page    = max(1, (int) ($_GET['page'] ?? 1));
        $perPage = min(100, max(1, (int) ($_GET['per_page'] ?? 20)));
        $search  = $_GET['search'] ?? '';
        $role    = $_GET['role']   ?? '';

        $result = (new User($this->db))->all($page, $perPage, $search, $role);
        Response::paginated($result['items'], $result['total'], $page, $perPage);
    }

    public function createUser(): void
    {
        // Only system admins may create users
        if (($_SERVER['X_USER_ADMIN_TYPE'] ?? null) !== 'system_admin') {
            Response::error('Only the System Administrator can create users', 403);
            return;
        }

        $input = json_decode(file_get_contents('php://input'), true) ?: [];
        $v = new \App\Helpers\Validator();
        $v->required('id_number', $input['id_number'] ?? '', 'ID Number');
        $v->idNumber('id_number', $input['id_number'] ?? '');
        $v->required('full_name', $input['full_name'] ?? '', 'Full Name');
        $v->string('full_name', $input['full_name'] ?? '', 2, 120);
        $v->required('email', $input['email'] ?? '', 'Email');
        $v->email('email', $input['email'] ?? '');
        $v->required('password', $input['password'] ?? '', 'Password');
        $v->string('password', $input['password'] ?? '', 8, 100);
        $v->required('role', $input['role'] ?? '', 'Role');
        $v->in('role', $input['role'] ?? '', ['police', 'admin']);
        if ($v->hasErrors()) { Response::error($v->firstError(), 422, $v->getErrors()); return; }

        $userModel = new User($this->db);
        if ($userModel->findByEmail(trim($input['email']))) {
            Response::error('An account with this email already exists', 409);
            return;
        }
        if ($userModel->findByIdNumber(trim($input['id_number']))) {
            Response::error('An account with this ID number already exists', 409);
            return;
        }

        // Admins created here get a subtype; police get a station
        $adminType = null;
        if ($input['role'] === 'admin') {
            $adminType = in_array($input['admin_type'] ?? '', ['system_admin','content_admin','ops_admin'])
                ? $input['admin_type'] : 'ops_admin';
        }

        $id = $userModel->create([
            'id_number'     => trim($input['id_number']),
            'full_name'     => trim($input['full_name']),
            'email'         => trim(strtolower($input['email'])),
            'phone'         => $input['phone'] ?? null,
            'password_hash' => password_hash($input['password'], PASSWORD_ARGON2ID),
            'role'          => $input['role'],
            'admin_type'    => $adminType,
            'station'       => $input['role'] === 'police' ? ($input['station'] ?? null) : null,
        ]);

        (new AdminLog($this->db))->create([
            'user_id'     => $_SERVER['X_USER_ID'],
            'action'      => 'user_create',
            'target_type' => 'user',
            'target_id'   => $id,
            'details'     => ['email' => $input['email'], 'role' => $input['role'], 'admin_type' => $adminType],
        ]);

        Response::success($userModel->findById($id), 'User created', 201);
    }

    public function updateUser(array $params): void
    {
        $id    = (int) $params['id'];
        $input = json_decode(file_get_contents('php://input'), true) ?: [];
        $userModel = new User($this->db);

        $user = $userModel->findById($id);
        if (!$user) { Response::error('User not found', 404); return; }

        if (isset($input['is_active'])) {
            $userModel->updateStatus($id, (int) $input['is_active']);
        }

        if (isset($input['role']) && in_array($input['role'], ['citizen','police','admin'])) {
            $stmt = $this->db->prepare('UPDATE users SET role = ? WHERE id = ?');
            $stmt->execute([$input['role'], $id]);
        }

        (new AdminLog($this->db))->create([
            'user_id'     => $_SERVER['X_USER_ID'],
            'action'      => 'user_update',
            'target_type' => 'user',
            'target_id'   => $id,
            'details'     => $input,
        ]);

        Response::success($userModel->findById($id), 'User updated');
    }

    public function analytics(): void
    {
        $incidentModel = new Incident($this->db);

        Response::success([
            'by_status'    => $incidentModel->countByStatus(),
            'by_category'  => $incidentModel->countByCategory(),
            'by_month'     => $incidentModel->countByMonth(12),
            'total'        => $incidentModel->total(),
        ]);
    }

    public function logs(): void
    {
        $page = max(1, (int) ($_GET['page'] ?? 1));
        $result = (new AdminLog($this->db))->all($page, 50);
        Response::paginated($result['items'], $result['total'], $page, 50);
    }
}
