<?php
/**
 * Front Controller — all requests route through here.
 */

$__root = dirname(__DIR__);

// Load config
$databaseConfig = require $__root . '/config/database.php';
$appConfig      = require $__root . '/config/app.php';

// ── Autoloader ──────────────────────────────────────────────
spl_autoload_register(function ($class) {
    $prefix = 'App\\';
    $base   = dirname(__DIR__) . '/app/';
    if (strncmp($prefix, $class, strlen($prefix)) !== 0) return;
    $relative = substr($class, strlen($prefix));
    // Directories are lowercase on disk: Controllers/ → controllers/
    $parts = explode('/', str_replace('\\', '/', $relative));
    $dir   = strtolower(implode('/', array_slice($parts, 0, -1)));
    $file  = end($parts);
    $path  = $base . ($dir ? $dir . '/' : '') . $file . '.php';
    if (file_exists($path)) require $path;
});

// ── Load helpers (no namespace, loaded manually) ────────────
require_once $__root . '/app/helpers/Response.php';
require_once $__root . '/app/helpers/JWT.php';
require_once $__root . '/app/helpers/Validator.php';

use App\Helpers\Response;

// ── CORS ────────────────────────────────────────────────────
header('Access-Control-Allow-Origin: *');
header('Access-Control-Allow-Methods: GET, POST, PUT, PATCH, DELETE, OPTIONS');
header('Access-Control-Allow-Headers: Content-Type, Authorization');
header('Content-Type: application/json; charset=utf-8');

if ($_SERVER['REQUEST_METHOD'] === 'OPTIONS') {
    http_response_code(204);
    exit;
}

// ── DB singleton ────────────────────────────────────────────
function db(): PDO {
    static $pdo = null;
    if ($pdo === null) {
        $cfg = require dirname(__DIR__) . '/config/database.php';
        $dsn = "mysql:host={$cfg['host']};port={$cfg['port']};dbname={$cfg['name']};charset={$cfg['charset']}";
        $pdo = new PDO($dsn, $cfg['user'], $cfg['pass'], [
            PDO::ATTR_ERRMODE            => PDO::ERRMODE_EXCEPTION,
            PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
            PDO::ATTR_EMULATE_PREPARES   => false,
        ]);
    }
    return $pdo;
}

// ── Router ───────────────────────────────────────────────────
$method = $_SERVER['REQUEST_METHOD'];
$uri    = parse_url($_SERVER['REQUEST_URI'], PHP_URL_PATH);
$uri    = rtrim($uri, '/') ?: '/';
$routes = require dirname(__DIR__) . '/config/routes.php';

foreach ($routes as $pattern => $def) {
    [$handler, $middlewares] = $def;

    // Extract method + path
    $parts   = explode(' ', trim($pattern), 2);
    $patMethod = $parts[0];
    $patPath   = trim($parts[1] ?? '/');

    if ($method !== $patMethod) continue;

    // Convert pattern to regex
    $regex = preg_replace('#:(\w+)#', '(?P<$1>[0-9]+)', $patPath);
    $regex = '#^' . $regex . '$#';

    if (!preg_match($regex, $uri, $matches)) continue;

    // Extract named params
    $params = array_filter($matches, 'is_string', ARRAY_FILTER_USE_KEY);

    // Run middleware stack
    $pdo = db();
    foreach ($middlewares as $mw) {
        $mwParts = explode(':', $mw);
        $mwName  = $mwParts[0];
        // Split comma-separated args: rbac:police,admin → ['police','admin']
        $mwArgs  = !empty($mwParts[1]) ? explode(',', $mwParts[1]) : [];

        // Load middleware file — handle case variations (RBAC vs Rbac)
        $mwFile = $__root . '/app/middleware/' . ucfirst($mwName) . '.php';
        if (!file_exists($mwFile)) {
            // Try uppercase variant
            $mwFile = $__root . '/app/middleware/' . strtoupper($mwName) . '.php';
        }
        if (!file_exists($mwFile)) {
            Response::json(['error' => "Unknown middleware: $mwName"], 500);
            exit;
        }
        require_once $mwFile;

        // Map to FQCN
        $mwClassMap = [
            'auth' => 'App\\Middleware\\Auth',
            'rbac' => 'App\\Middleware\\RBAC',
            'ratelimiter' => 'App\\Middleware\\RateLimiter',
        ];
        $className = $mwClassMap[strtolower($mwName)] ?? 'App\\Middleware\\' . ucfirst($mwName);
        $middleware = new $className($pdo, $appConfig);
        $result    = $middleware->handle($params, $mwArgs);
        if ($result !== true) {
            exit; // Middleware already sent a response
        }
    }

    // Dispatch to controller
    [$ctrlName, $action] = explode('@', $handler);

    // Map short name to fully qualified class name
    $classMap = [
        'AuthController'       => 'App\\Controllers\\AuthController',
        'IncidentController'   => 'App\\Controllers\\IncidentController',
        'AdminController'      => 'App\\Controllers\\AdminController',
        'EvidenceController'   => 'App\\Controllers\\EvidenceController',
        'NotificationController'=> 'App\\Controllers\\NotificationController',
        'StatsController'      => 'App\\Controllers\\StatsController',
    ];

    $fqcn = $classMap[$ctrlName] ?? 'App\\Controllers\\' . $ctrlName;

    // Load controller file (lowercase directory)
    $ctrlFile = $__root . '/app/controllers/' . $ctrlName . '.php';
    if (!file_exists($ctrlFile)) {
        Response::json(['error' => "Controller file not found: $ctrlName"], 500);
        exit;
    }
    require_once $ctrlFile;

    if (!class_exists($fqcn)) {
        Response::json(['error' => "Controller class not found: $fqcn"], 500);
        exit;
    }

    $controller = new $fqcn(db(), $appConfig);
    $controller->$action($params);
    exit;
}

// 404
Response::json(['error' => 'Not found'], 404);
