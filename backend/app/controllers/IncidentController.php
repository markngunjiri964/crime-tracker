<?php
namespace App\Controllers;

use App\Helpers\Response;
use App\Helpers\Validator;
use App\Models\Incident;
use App\Models\Notification;
use App\Models\AdminLog;
use App\Models\CaseHistory;

class IncidentController
{
    private \PDO $db;
    private array $config;
    private Incident $incidentModel;
    private Notification $notifModel;

    public function __construct(\PDO $db, array $config)
    {
        $this->db            = $db;
        $this->config        = $config;
        $this->incidentModel = new Incident($db);
        $this->notifModel    = new Notification($db);
    }

    /** Citizen: list own incidents */
    public function index(): void
    {
        $page    = max(1, (int) ($_GET['page'] ?? 1));
        $perPage = min(50, max(1, (int) ($_GET['per_page'] ?? $this->config['per_page'])));

        $filters = [
            'reported_by' => $_SERVER['X_USER_ID'],
            'status'      => $_GET['status']   ?? '',
            'category'    => $_GET['category'] ?? '',
            'search'      => $_GET['search']   ?? '',
        ];

        $result = $this->incidentModel->index($page, $perPage, $filters);
        Response::paginated($result['items'], $result['total'], $page, $perPage);
    }

    /** Citizen: create incident report */
    public function store(): void
    {
        $input = json_decode(file_get_contents('php://input'), true) ?: [];

        $v = new Validator();
        $v->required('category', $input['category'] ?? '', 'Category');
        $v->in('category', $input['category'] ?? '', [
            'theft','assault','burglary','robbery','vandalism','fraud',
            'drug_offence','domestic_violence','traffic_offence',
            'missing_person','homicide','other',
        ]);
        $v->required('description', $input['description'] ?? '', 'Description');
        $v->string('description', $input['description'] ?? '', 10, 5000);
        $v->required('date_of_incident', $input['date_of_incident'] ?? '', 'Date of incident');
        $v->maxLength('location_name', $input['location_name'] ?? '', 255, 'Location');
        $v->in('priority', $input['priority'] ?? '', ['low','medium','high','critical'], 'Priority');
        if ($v->hasErrors()) { Response::error($v->firstError(), 422, $v->getErrors()); return; }

        // Validate GPS if provided
        if (!empty($input['latitude']) && !empty($input['longitude'])) {
            $lat = (float) $input['latitude'];
            $lng = (float) $input['longitude'];
            if ($lat < -90 || $lat > 90 || $lng < -180 || $lng > 180) {
                Response::error('Invalid GPS coordinates', 422);
                return;
            }
        }

        $incidentId = $this->incidentModel->create([
            'category'        => $input['category'],
            'description'     => trim($input['description']),
            'date_of_incident'=> $input['date_of_incident'],
            'latitude'        => $input['latitude'] ?? null,
            'longitude'       => $input['longitude'] ?? null,
            'location_name'   => trim($input['location_name'] ?? ''),
            'priority'        => $input['priority'] ?? 'medium',
            'is_anonymous'    => !empty($input['is_anonymous']) ? 1 : 0,
            'reported_by'     => $_SERVER['X_USER_ID'],
        ]);

        // Create initial status history
        CaseHistory::class;
        $ch = new CaseHistory($this->db);
        $ch->log($incidentId, null, 'pending', $_SERVER['X_USER_ID'], 'Incident reported');

        // Notify all admins
        $stmt = $this->db->prepare("SELECT id FROM users WHERE role IN ('police','admin')");
        $stmt->execute();
        while ($officer = $stmt->fetch()) {
            $this->notifModel->create([
                'user_id'    => $officer['id'],
                'title'      => 'New Incident Reported',
                'message'    => "Incident #" . $this->incidentModel->findById($incidentId)['incident_number'] . " has been reported.",
                'type'       => 'info',
                'incident_id'=> $incidentId,
            ]);
        }

        $incident = $this->incidentModel->findById($incidentId);
        Response::success($incident, 'Incident reported successfully', 201);
    }

    /** View single incident */
    public function show(array $params): void
    {
        $id   = (int) $params['id'];
        $role = $_SERVER['X_USER_ROLE'];
        $userId = $_SERVER['X_USER_ID'];

        $incident = $this->incidentModel->findById($id);
        if (!$incident) { Response::error('Incident not found', 404); return; }

        // Citizens can only see their own
        if ($role === 'citizen' && (int) $incident['reported_by'] !== $userId) {
            Response::error('Access denied', 403);
            return;
        }

        $incident['history'] = $this->incidentModel->history($id);

        $evStmt = $this->db->prepare('SELECT id, file_name, file_type, file_size, created_at FROM evidence WHERE incident_id = ?');
        $evStmt->execute([$id]);
        $incident['evidence'] = $evStmt->fetchAll();

        Response::success($incident);
    }

    /** Police/Admin: update incident status */
    public function updateStatus(array $params): void
    {
        $id      = (int) $params['id'];
        $userId  = $_SERVER['X_USER_ID'];
        $input   = json_decode(file_get_contents('php://input'), true) ?: [];

        $validTransitions = [
            'pending'      => ['investigating', 'closed'],
            'investigating'=> ['assigned', 'resolved', 'closed'],
            'assigned'     => ['investigating', 'resolved', 'closed'],
            'resolved'     => ['closed', 'investigating'],
            'closed'       => [],
        ];

        $v = new Validator();
        $v->required('status', $input['status'] ?? '', 'Status');
        $v->in('status', $input['status'] ?? '', array_keys($validTransitions));
        if ($v->hasErrors()) { Response::error($v->firstError(), 422, $v->getErrors()); return; }

        $incident = $this->incidentModel->findById($id);
        if (!$incident) { Response::error('Incident not found', 404); return; }

        $newStatus = $input['status'];
        $oldStatus = $incident['status'];

        if (!in_array($newStatus, $validTransitions[$oldStatus] ?? [], true)) {
            Response::error("Cannot transition from '$oldStatus' to '$newStatus'", 422);
            return;
        }

        $this->incidentModel->updateStatus($id, $newStatus, $userId, $input['remarks'] ?? null);

        // Notify reporter
        if ($incident['reported_by']) {
            $this->notifModel->create([
                'user_id'    => $incident['reported_by'],
                'title'      => 'Case Status Updated',
                'message'    => "Your report {$incident['incident_number']} status changed to: $newStatus.",
                'type'       => 'status_change',
                'incident_id'=> $id,
            ]);
        }

        // Log admin action
        (new AdminLog($this->db))->create([
            'user_id'     => $userId,
            'action'      => 'status_update',
            'target_type' => 'incident',
            'target_id'   => $id,
            'details'     => ['old' => $oldStatus, 'new' => $newStatus, 'remarks' => $input['remarks'] ?? null],
        ]);

        Response::success($this->incidentModel->findById($id), 'Status updated');
    }

    /** Citizen: upload evidence for an incident */
    public function evidence(array $params): void
    {
        $id      = (int) $params['id'];
        $userId  = $_SERVER['X_USER_ID'];
        $incident = $this->incidentModel->findById($id);

        if (!$incident) { Response::error('Incident not found', 404); return; }
        if ((int) $incident['reported_by'] !== $userId) { Response::error('Access denied', 403); return; }

        if (empty($_FILES['evidence'])) {
            Response::error('No file uploaded', 400);
            return;
        }

        $file = $_FILES['evidence'];
        if ($file['error'] !== UPLOAD_ERR_OK) {
            Response::error('Upload failed: error code ' . $file['error'], 400);
            return;
        }
        if ($file['size'] > $this->config['upload_max_size']) {
            Response::error('File too large (max 10 MB)', 400);
            return;
        }

        $finfo = finfo_open(FILEINFO_MIME_TYPE);
        $mimeType = finfo_file($finfo, $file['tmp_name']);
        finfo_close($finfo);

        if (!in_array($mimeType, $this->config['upload_allowed_types'], true)) {
            Response::error('File type not allowed: ' . $mimeType, 400);
            return;
        }

        // Save file
        $ext = pathinfo($file['name'], PATHINFO_EXTENSION);
        $storedName = bin2hex(random_bytes(16)) . '.' . $ext;
        $uploadDir  = __DIR__ . '/../../public/storage/uploads/evidence/';
        if (!is_dir($uploadDir)) mkdir($uploadDir, 0755, true);
        move_uploaded_file($file['tmp_name'], $uploadDir . $storedName);

        $evId = (new \App\Models\Evidence($this->db))->create([
            'incident_id' => $id,
            'file_path'   => "storage/uploads/evidence/$storedName",
            'file_name'   => $file['name'],
            'file_type'   => $mimeType,
            'file_size'   => $file['size'],
            'uploaded_by' => $userId,
        ]);

        Response::success(['id' => $evId, 'file_name' => $file['name']], 'Evidence uploaded', 201);
    }
}
