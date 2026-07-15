<?php
namespace App\Controllers;

use App\Helpers\Response;
use App\Models\Notification;

class NotificationController
{
    private \PDO $db;
    private Notification $model;

    public function __construct(\PDO $db, array $config)
    {
        $this->db    = $db;
        $this->model = new Notification($db);
    }

    public function index(): void
    {
        $userId = $_SERVER['X_USER_ID'];
        $notifications = $this->model->forUser($userId);
        $unread = $this->model->unreadCount($userId);

        Response::success(['notifications' => $notifications, 'unread_count' => $unread]);
    }

    public function read(array $params): void
    {
        $id     = (int) $params['id'];
        $userId = $_SERVER['X_USER_ID'];
        $this->model->markRead($id, $userId);
        Response::success(null, 'Marked as read');
    }

    public function readAll(): void
    {
        $userId = $_SERVER['X_USER_ID'];
        $this->model->markAllRead($userId);
        Response::success(null, 'All marked as read');
    }
}
