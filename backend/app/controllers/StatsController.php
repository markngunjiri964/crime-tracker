<?php
namespace App\Controllers;

use App\Helpers\Response;
use App\Models\Incident;
use App\Models\User;

class StatsController
{
    private \PDO $db;

    public function __construct(\PDO $db, array $config)
    {
        $this->db = $db;
    }

    public function index(): void
    {
        $incidentModel = new Incident($this->db);
        $userModel     = new User($this->db);

        Response::success([
            'total_incidents'  => $incidentModel->total(),
            'total_users'      => $userModel->total(),
            'by_status'        => $incidentModel->countByStatus(),
            'by_category'      => $incidentModel->countByCategory(),
        ]);
    }
}
