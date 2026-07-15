<?php
namespace App\Controllers;

use App\Helpers\Response;
use App\Models\Evidence;

class EvidenceController
{
    private \PDO $db;
    private array $config;

    public function __construct(\PDO $db, array $config)
    {
        $this->db     = $db;
        $this->config = $config;
    }

    public function store(array $params): void
    {
        $id     = (int) $params['id'];
        $userId = $_SERVER['X_USER_ID'];
        $evModel = new Evidence($this->db);

        // Verify incident ownership
        $stmt = $this->db->prepare('SELECT reported_by FROM incidents WHERE id = ?');
        $stmt->execute([$id]);
        $incident = $stmt->fetch();
        if (!$incident) { Response::error('Incident not found', 404); return; }
        if ((int) $incident['reported_by'] !== $userId && $_SERVER['X_USER_ROLE'] === 'citizen') {
            Response::error('Access denied', 403);
            return;
        }

        if (empty($_FILES['evidence'])) {
            Response::error('No file uploaded', 400);
            return;
        }

        $file = $_FILES['evidence'];
        if ($file['error'] !== UPLOAD_ERR_OK) {
            Response::error('Upload failed', 400);
            return;
        }
        if ($file['size'] > $this->config['upload_max_size']) {
            Response::error('File too large (max 10 MB)', 400);
            return;
        }

        $finfo    = finfo_open(FILEINFO_MIME_TYPE);
        $mimeType = finfo_file($finfo, $file['tmp_name']);
        finfo_close($finfo);

        if (!in_array($mimeType, $this->config['upload_allowed_types'], true)) {
            Response::error('File type not allowed', 400);
            return;
        }

        $ext        = pathinfo($file['name'], PATHINFO_EXTENSION);
        $storedName = bin2hex(random_bytes(16)) . '.' . $ext;
        $uploadDir  = __DIR__ . '/../../public/storage/uploads/evidence/';
        if (!is_dir($uploadDir)) mkdir($uploadDir, 0755, true);
        move_uploaded_file($file['tmp_name'], $uploadDir . $storedName);

        $evId = $evModel->create([
            'incident_id' => $id,
            'file_path'   => "storage/uploads/evidence/$storedName",
            'file_name'   => $file['name'],
            'file_type'   => $mimeType,
            'file_size'   => $file['size'],
            'uploaded_by' => $userId,
        ]);

        Response::success(['id' => $evId], 'Evidence uploaded', 201);
    }
}
