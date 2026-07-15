<?php
/**
 * Database Configuration — PDO MySQL Connection
 */

return [
    'host'   => getenv('DB_HOST')   ?: '127.0.0.1',
    'port'   => getenv('DB_PORT')   ?: '3306',
    'name'   => getenv('DB_NAME')   ?: 'crime_tracker',
    'user'   => getenv('DB_USER')   ?: 'root',
    'pass'   => getenv('DB_PASS')   ?: '',
    'charset'=> 'utf8mb4',
];
