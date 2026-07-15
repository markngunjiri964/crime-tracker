<?php
/**
 * Seed Data Integrity Verifier
 * Run: php tests/seed_test.php
 */

$config = require __DIR__ . '/../backend/config/database.php';

$dsn = "mysql:host={$config['host']};port={$config['port']};dbname={$config['name']};charset={$config['charset']}";

try {
    $pdo = new PDO($dsn, $config['user'], $config['pass'], [
        PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION,
        PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
    ]);
} catch (PDOException $e) {
    echo "DATABASE CONNECTION FAILED: " . $e->getMessage() . "\n";
    exit(1);
}

$pass = 0;
$fail = 0;

function ok(string $label): void {
    global $pass;
    $pass++;
    echo "  \xE2\x9C\x93 $label\n";
}

function nok(string $label, string $detail = ''): void {
    global $fail;
    $fail++;
    $msg = "  \xE2\x9C\x97 $label";
    if ($detail) $msg .= " -- $detail";
    echo "$msg\n";
}

echo "============================================\n";
echo "  Crime Tracker — Seed Data Integrity Check\n";
echo "============================================\n\n";

// ── Row counts ───────────────────────────────────────────────
echo "--- Row Counts ---\n";

$counts = [
    'users'               => 65,
    'incidents'           => 350,
    'evidence'            => 450,
    'case_status_history' => 1099,
    'notifications'       => 200,
    'admin_logs'          => 80,
];

foreach ($counts as $table => $expected) {
    $stmt = $pdo->query("SELECT COUNT(*) AS cnt FROM $table");
    $actual = (int) $stmt->fetch()['cnt'];
    if ($actual === $expected) {
        ok("$table: $actual rows (expected $expected)");
    } else {
        nok("$table: $actual rows (expected $expected)");
    }
}

// ── Incident number format ───────────────────────────────────
echo "\n--- Incident Number Format (CRM-YYYY-XXXX) ---\n";

$stmt = $pdo->query("SELECT incident_number FROM incidents");
$bad = 0;
$total = 0;
while ($row = $stmt->fetch()) {
    $total++;
    if (!preg_match('/^CRM-\d{4}-\d{4}$/', $row['incident_number'])) {
        $bad++;
    }
}
if ($bad === 0) {
    ok("All $total incidents have valid CRM-YYYY-XXXX format");
} else {
    nok("$bad / $total incidents have invalid incident_number format");
}

// ── Status values ────────────────────────────────────────────
echo "\n--- Incident Status Values ---\n";

$validStatuses = ['pending', 'investigating', 'assigned', 'resolved', 'closed'];
$stmt = $pdo->query("SELECT DISTINCT status FROM incidents");
$actualStatuses = $stmt->fetchAll(PDO::FETCH_COLUMN);
$invalid = array_diff($actualStatuses, $validStatuses);

if (empty($invalid)) {
    ok("All incident statuses are valid: " . implode(', ', $actualStatuses));
} else {
    nok("Invalid statuses found: " . implode(', ', $invalid));
}

// ── Password verification ────────────────────────────────────
echo "\n--- Password Verification ('password123') ---\n";

// bcrypt hash of 'password123' matching the seed data
$hash = '$2y$10$92IXUNpkjO0rOQ5byMi.Ye4oKoEa3Ro9llC/.og/at2.uheWG/igi';
$stmt = $pdo->query("SELECT COUNT(*) AS cnt FROM users WHERE password_hash = " . $pdo->quote($hash));
$count = (int) $stmt->fetch()['cnt'];

if (password_verify('password123', $hash)) {
    ok("password_hash crypt matches 'password123' (bcrypt verified)");
} else {
    nok("password_hash does not verify against 'password123'");
}

if ($count > 0) {
    ok("$count users share the seed password_hash");
} else {
    nok("No users found with the seed password_hash");
}

echo "\n============================================\n";
$total = $pass + $fail;
echo "  $pass passed  $fail failed  ($total total)\n";
echo "============================================\n";

exit($fail > 0 ? 1 : 0);
