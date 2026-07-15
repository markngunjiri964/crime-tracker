<?php
/**
 * Crime Tracker — Database Seeder
 *
 * Generates realistic dummy data for Nairobi County crime reports.
 * Usage:
 *   php seed.php --dry-run    → outputs SQL to stdout
 *   php seed.php --execute    → runs against MySQL (reads ../backend/config/database.php)
 *   php seed.php              → defaults to --dry-run
 */

$isExecute = in_array('--execute', $argv);

// ── Password hash (password123) ────────────────────────────
$PASSWORD_HASH = password_hash('password123', PASSWORD_BCRYPT);

// ── Helper functions ────────────────────────────────────────
function q(string $s): string {
    return "'" . addslashes($s) . "'";
}

function randomDate(string $from, string $to): string {
    $f = strtotime($from);
    $t = strtotime($to);
    $t2 = mt_rand($f, $t);
    return date('Y-m-d H:i:s', $t2);
}

function pick(array $arr): mixed {
    return $arr[array_rand($arr)];
}

function weightedPick(array $map): string {
    // $map = ['value' => weight, ...]
    $total = array_sum($map);
    $r = mt_rand(1, $total);
    $cum = 0;
    foreach ($map as $val => $w) {
        $cum += $w;
        if ($r <= $cum) return $val;
    }
    return array_key_last($map);
}

// ── Data pools ──────────────────────────────────────────────
$estates = [
    // Pilot estates (heavier weight)
    'Buruburu'       => ['lat' => -1.2833, 'lng' => 36.8833, 'weight' => 20],
    'Umoja'          => ['lat' => -1.2810, 'lng' => 36.8900, 'weight' => 18],
    'Dandora'        => ['lat' => -1.2630, 'lng' => 36.8900, 'weight' => 22],
    // Extended estates
    'Kariobangi'     => ['lat' => -1.2680, 'lng' => 36.8750, 'weight' => 10],
    'Donholm'        => ['lat' => -1.2900, 'lng' => 36.8920, 'weight' => 8],
    'Kahawa'         => ['lat' => -1.1980, 'lng' => 36.9300, 'weight' => 7],
    'Roysambu'       => ['lat' => -1.2230, 'lng' => 36.8900, 'weight' => 9],
    'Kasarani'       => ['lat' => -1.2280, 'lng' => 36.8900, 'weight' => 8],
    'Mathare'        => ['lat' => -1.2600, 'lng' => 36.8580, 'weight' => 15],
    'Huruma'         => ['lat' => -1.2550, 'lng' => 36.8600, 'weight' => 12],
    'Kawangware'     => ['lat' => -1.2870, 'lng' => 36.7470, 'weight' => 10],
    'Langata'        => ['lat' => -1.3450, 'lng' => 36.7830, 'weight' => 5],
    'Westlands'      => ['lat' => -1.2670, 'lng' => 36.8030, 'weight' => 6],
    'CBD'            => ['lat' => -1.2864, 'lng' => 36.8172, 'weight' => 12],
    'Eastleigh'      => ['lat' => -1.2630, 'lng' => 36.8530, 'weight' => 10],
];

$categories = [
    'theft'              => 25,
    'assault'            => 15,
    'burglary'           => 15,
    'robbery'            => 12,
    'vandalism'          => 5,
    'fraud'              => 8,
    'drug_offence'       => 6,
    'domestic_violence'  => 5,
    'traffic_offence'    => 4,
    'missing_person'     => 2,
    'homicide'           => 1,
    'other'              => 2,
];

$statuses = ['pending' => 10, 'investigating' => 25, 'assigned' => 30, 'resolved' => 25, 'closed' => 10];
$priorities = ['low' => 20, 'medium' => 40, 'high' => 30, 'critical' => 10];

$descriptionTemplates = [
    'theft' => [
        'Mobile phone snatched while walking along {estate} road near the shopping centre.',
        'Bag stolen from outside a shop in {estate} market area.',
        'Bicycle stolen from outside a residence in {estate}.',
        'Pickpocketing incident at {estate} bus stage — wallet and phone taken.',
        'Shop break-in at {estate} — merchandise worth KES 45,000 stolen.',
        'Vehicle side mirror stolen while parked near {estate} primary school.',
        'Laundry stolen from clothesline at a residence in {estate}.',
        'Phone stolen during a boda-boda ride through {estate}.',
    ],
    'assault' => [
        'Physical altercation between two men at a bar in {estate}.',
        'Woman assaulted by neighbor during a dispute over parking space in {estate}.',
        'Teenager beaten by unknown persons near {estate} playground.',
        'Assault during a football match at {estate} sports ground.',
        'Road rage incident — driver punched another motorist near {estate}.',
        'Domestic dispute turned physical in {estate} apartment block.',
    ],
    'burglary' => [
        'House broken into while family was away in {estate}. Electronics and cash stolen.',
        'Apartment ransacked overnight in {estate} — jewellery and laptop taken.',
        'Break-in at a workshop in {estate} — tools worth KES 80,000 stolen.',
        'Back door forced open at a residence in {estate}. Safe containing documents taken.',
        'Burglary attempt at {estate} pharmacy — alarm triggered, suspects fled.',
    ],
    'robbery' => [
        'Armed robbery at an M-Pesa shop in {estate} — KES 120,000 stolen.',
        'Motorcycle rider robbed at gunpoint near {estate} junction.',
        'Group of three robbers targeted a pedestrian in {estate} — phone and wallet taken.',
        'Cash-in-transit guard attacked near {estate} — partial loot recovered.',
        'Robbery at a petrol station in {estate} during late night shift.',
    ],
    'vandalism' => [
        'Street lights vandalized along {estate} main road.',
        'Graffiti spray-painted on a church wall in {estate}.',
        'Water pipes damaged by unknown persons in {estate} estate.',
        'Public bus shelter glass shattered in {estate}.',
    ],
    'fraud' => [
        'Fake M-Pesa agent defrauded residents of KES 35,000 in {estate}.',
        'Identity theft — victim discovered unauthorized loans in {estate}.',
        'Online marketplace fraud — paid for goods never delivered, {estate}.',
        'Forged title deed scam targeting elderly residents in {estate}.',
        'SIM swap fraud — victim lost M-Pesa balance of KES 28,000 in {estate}.',
    ],
    'drug_offence' => [
        'Suspected drug dealing operation raided in {estate} — arrests made.',
        'Cannabis found during a stop-and-search in {estate}.',
        'Suspected heroin den identified in {estate} backstreet.',
        'Drug packaging materials found near {estate} primary school.',
    ],
    'domestic_violence' => [
        'Report of ongoing domestic abuse at a residence in {estate}.',
        'Woman seeking protection order against husband in {estate}.',
        'Child welfare concern — reports of neglect in {estate} household.',
        'Verbal threats and intimidation reported in {estate} apartment.',
    ],
    'traffic_offence' => [
        'Hit-and-run incident near {estate} junction — pedestrian injured.',
        'Reckless driving reported on {estate} main road.',
        'Drunk driving checkpoint — driver arrested near {estate}.',
        'Matatu involved in a minor collision at {estate} roundabout.',
    ],
    'missing_person' => [
        '14-year-old girl last seen at {estate} market — family concerned.',
        'Elderly man with dementia missing from {estate} residence.',
        'College student failed to return home to {estate} for 3 days.',
    ],
    'homicide' => [
        'Body found in an abandoned building in {estate} — circumstances under investigation.',
        'Fatal stabbing reported near {estate} nightlife area.',
    ],
    'other' => [
        'Noise complaint from a construction site in {estate}.',
        'Stray dog pack terrorizing residents in {estate}.',
        'Unauthorized gathering at {estate} park — public order concern.',
    ],
];

$firstNames = [
    'James','Mary','John','Grace','Peter','Faith','Joseph','Joyce','Daniel','Agnes',
    'David','Jane','Michael','Sarah','Charles','Alice','Patrick','Elizabeth','George','Margaret',
    'Samuel','Rose','Benjamin','Lily','Samuel','Diana','Andrew','Nancy','Stephen','Hannah',
    'Paul','Catherine','Francis','Martha','Ibrahim','Esther','Kevin','Ruth','Brian','Deborah',
    'Anthony','Lydia','Kennedy','Evelyn','Martin','Caroline','Julius','Janet','Emmanuel','Sandra',
    'Elijah','Rebecca','Isaiah','Naomi','Philip','Vanessa','Hosea','Sylvia','Isaac','Priscilla',
];

$lastNames = [
    'Mwangi','Wanjiru','Odhiambo','Akinyi','Kamau','Njeri','Onyango','Wambui','Mutua','Njoki',
    'Otieno','Achieng','Kimani','Muthoni','Ouma','Owino','Njuguna','Juma','Kariuki','Nyambura',
    'Kamotho','Wairimu','Opiyo','Adhiambo','Wachira','Wanjiku','Ogutu','Omollo','Gichuru','Atieno',
    'Njoroge','Mwende','Okeyo','Chebet','Macharia','Waceke','Okoth','Auma','Irungu','Awino',
    'Mburu','Ndegwa','Odhiambo','Nyokabi','Maina','Adhiambo','Kiptoo','Jepkoech','Mwangangi','Nafula',
];

$stations = [
    'Buruburu Police Station','Umoja Police Post','Dandora Police Station',
    'Kariobangi Police Station','Kasarani Police Station','Mathare Police Station',
    'Central Police Station','Eastleigh Police Station','Kilimani Police Station',
    'Westlands Police Station',
];

// ── Generate SQL ────────────────────────────────────────────
$sql = [];
$sql[] = '-- ===========================================================';
$sql[] = '-- Crime Tracker — Seed Data';
$sql[] = '-- Generated: ' . date('Y-m-d H:i:s');
$sql[] = '-- ===========================================================';
$sql[] = '';
$sql[] = 'USE crime_tracker;';
$sql[] = '';
$sql[] = 'SET FOREIGN_KEY_CHECKS = 0;';
$sql[] = 'TRUNCATE TABLE rate_limits;';
$sql[] = 'TRUNCATE TABLE admin_logs;';
$sql[] = 'TRUNCATE TABLE notifications;';
$sql[] = 'TRUNCATE TABLE case_status_history;';
$sql[] = 'TRUNCATE TABLE evidence;';
$sql[] = 'TRUNCATE TABLE incidents;';
$sql[] = 'TRUNCATE TABLE users;';
$sql[] = 'SET FOREIGN_KEY_CHECKS = 1;';
$sql[] = '';

// ── USERS ──────────────────────────────────────────────────
$sql[] = '-- ── USERS ──────────────────────────────────────────────────────';
$sql[] = '';

// Admins
$admins = [
    ['admin001','ICT Director',    'admin@nairobi.go.ke',    '0722000001'],
    ['admin002','Deputy Director',  'deputy.admin@nairobi.go.ke','0722000002'],
    ['admin003','System Admin',     'sysadmin@nairobi.go.ke', '0722000003'],
];

foreach ($admins as $a) {
    $sql[] = "INSERT INTO users (id_number, full_name, email, phone, password_hash, role, station) VALUES (" .
             q($a[0]) . ',' . q($a[1]) . ',' . q($a[2]) . ',' . q($a[3]) . ',' .
             q($PASSWORD_HASH) . ",'admin',NULL);";
}
$sql[] = '';

// Police
$police = [
    ['PC00101','Inspector James Ouma',      'james.ouma@nps.go.ke',     '0733000001','Buruburu Police Station'],
    ['PC00102','Sergeant Grace Wanjiru',     'grace.wanjiru@nps.go.ke',  '0733000002','Dandora Police Station'],
    ['PC00103','Constable Peter Otieno',     'peter.otieno@nps.go.ke',   '0733000003','Umoja Police Post'],
    ['PC00104','Inspector Alice Mwangi',     'alice.mwangi@nps.go.ke',   '0733000004','Kariobangi Police Station'],
    ['PC00105','Sergeant Joseph Kimani',     'joseph.kimani@nps.go.ke',  '0733000005','Kasarani Police Station'],
    ['PC00106','Constable Faith Achieng',    'faith.achieng@nps.go.ke',  '0733000006','Mathare Police Station'],
    ['PC00107','Inspector Samuel Njoroge',   'samuel.njoroge@nps.go.ke', '0733000007','Central Police Station'],
    ['PC00108','Sergeant Agnes Wambui',      'agnes.wambui@nps.go.ke',   '0733000008','Eastleigh Police Station'],
    ['PC00109','Constable Daniel Onyango',   'daniel.onyango@nps.go.ke', '0733000009','Kilimani Police Station'],
    ['PC00110','Inspector Sarah Nyambura',   'sarah.nyambura@nps.go.ke', '0733000010','Westlands Police Station'],
    ['PC00111','Sergeant Charles Kamau',     'charles.kamau@nps.go.ke',  '0733000011','Buruburu Police Station'],
    ['PC00112','Constable Elizabeth Juma',   'elizabeth.juma@nps.go.ke', '0733000012','Dandora Police Station'],
];

foreach ($police as $p) {
    $sql[] = "INSERT INTO users (id_number, full_name, email, phone, password_hash, role, station) VALUES (" .
             q($p[0]) . ',' . q($p[1]) . ',' . q($p[2]) . ',' . q($p[3]) . ',' .
             q($PASSWORD_HASH) . ",'police'," . q($p[4]) . ");";
}
$sql[] = '';

// Citizens (50)
$sql[] = '-- Citizens (50 accounts)';
for ($i = 1; $i <= 50; $i++) {
    $fn  = pick($firstNames);
    $ln  = pick($lastNames);
    $num = str_pad($i, 4, '0', STR_PAD_LEFT);
    $email = strtolower($fn . '.' . $ln . ($i > 10 ? $i : '')) . '@gmail.com';
    $phone = '07' . str_pad(mt_rand(10000000, 99999999), 8, '0', STR_PAD_LEFT);
    $idNum = str_pad(mt_rand(10000000, 39999999), 8, '0', STR_PAD_LEFT);

    $sql[] = "INSERT INTO users (id_number, full_name, email, phone, password_hash, role, station) VALUES (" .
             q($idNum) . ',' . q("$fn $ln") . ',' . q($email) . ',' . q($phone) . ',' .
             q($PASSWORD_HASH) . ",'citizen',NULL);";
}
$sql[] = '';

// ── INCIDENTS ───────────────────────────────────────────────
$sql[] = '-- ── INCIDENTS (350 reports) ─────────────────────────────────────';
$sql[] = '';

$incidents = [];
$estateNames = array_keys($estates);

for ($i = 1; $i <= 350; $i++) {
    $estateKey  = pick($estateNames);
    $estate     = $estates[$estateKey];
    $category   = weightedPick($categories);
    $status     = weightedPick($statuses);
    $priority   = weightedPick($priorities);
    $desc       = pick($descriptionTemplates[$category]);
    $desc       = str_replace('{estate}', $estateKey, $desc);
    $date       = randomDate('2025-09-01 00:00:00', '2026-07-14 23:59:59');
    $num        = sprintf('CRM-2026-%04d', $i);
    $reportedBy = mt_rand(16, 65); // citizen IDs: 16-65
    $isAnon     = (mt_rand(1, 100) <= 15) ? 1 : 0; // 15% anonymous
    $station    = pick($stations);

    $lat  = $estate['lat'] + (mt_rand(-50, 50) / 10000);
    $lng  = $estate['lng'] + (mt_rand(-50, 50) / 10000);

    // Assign officer for investigating/assigned/resolved/closed
    $assignedTo = null;
    if (in_array($status, ['assigned','resolved','closed'])) {
        $assignedTo = mt_rand(4, 15); // police IDs: 4-15
    } elseif ($status === 'investigating') {
        $assignedTo = mt_rand(4, 15);
    }

    $sql[] = "INSERT INTO incidents (incident_number, category, description, date_of_incident, " .
             "latitude, longitude, location_name, status, priority, is_anonymous, reported_by, assigned_to, station) VALUES (" .
             q($num) . ',' . q($category) . ',' . q($desc) . ',' . q($date) . ',' .
             $lat . ',' . $lng . ',' . q("$estate Estate, Nairobi") . ',' .
             q($status) . ',' . q($priority) . ',' . $isAnon . ',' .
             $reportedBy . ',' . ($assignedTo ?: 'NULL') . ',' . q($station) . ");";

    $incidents[] = [
        'id'         => $i,
        'number'     => $num,
        'category'   => $category,
        'status'     => $status,
        'reported_by'=> $reportedBy,
        'assigned_to'=> $assignedTo,
        'date'       => $date,
    ];
}
$sql[] = '';

// ── EVIDENCE ────────────────────────────────────────────────
$sql[] = '-- ── EVIDENCE (450 records) ────────────────────────────────────';
$sql[] = '';

$evidenceTypes = ['image/jpeg','image/png','video/mp4','application/pdf'];
$evidenceExts  = ['jpg','png','mp4','pdf'];
$evidenceNames = [
    'scene_photo','damage_evidence','victim_statement','suspect_photo',
    'location_photo','injury_photo','property_photo','incident_scene',
    'cctv_screenshot','witness_photo','vehicle_damage','document_scan',
];

for ($i = 1; $i <= 450; $i++) {
    $incidentId = mt_rand(1, 350);
    $typeIdx    = array_rand($evidenceTypes);
    $type       = $evidenceTypes[$typeIdx];
    $ext        = $evidenceExts[$typeIdx];
    $name       = pick($evidenceNames) . "_{$i}.$ext";
    $stored     = bin2hex(random_bytes(8)) . ".$ext";
    $size       = ($ext === 'mp4') ? mt_rand(500000, 5000000) : mt_rand(50000, 2000000);
    $uploadedBy = $incidents[$incidentId - 1]['reported_by'];

    $sql[] = "INSERT INTO evidence (incident_id, file_path, file_name, file_type, file_size, uploaded_by) VALUES (" .
             $incidentId . ',' . q("storage/uploads/evidence/$stored") . ',' .
             q($name) . ',' . q($type) . ',' . $size . ',' . $uploadedBy . ");";
}
$sql[] = '';

// ── CASE STATUS HISTORY ─────────────────────────────────────
$sql[] = '-- ── CASE STATUS HISTORY (550+ records) ──────────────────────────';
$sql[] = '';

$historyId = 1;
$remarkSets = [
    'investigating' => [
        'Case assigned to investigating officer.',
        'Initial assessment complete. Investigation underway.',
        'Witness statements being collected.',
        'Scene of crime visited and documented.',
        'Evidence gathered and submitted for analysis.',
    ],
    'assigned' => [
        'Case assigned to officer for follow-up.',
        'Investigation report received. Case assigned for action.',
        'Additional evidence required. Case reassigned.',
    ],
    'resolved' => [
        'Suspect identified and arrested.',
        'Investigation complete. Case resolved.',
        'Mediation between parties successful.',
        'Property recovered and returned to owner.',
        'Case resolved through community policing initiative.',
    ],
    'closed' => [
        'Case closed — insufficient evidence to proceed.',
        'Case closed — complainant withdrew complaint.',
        'Case closed after court verdict.',
        'Administrative closure — duplicate report.',
    ],
];

foreach ($incidents as $inc) {
    $history = match($inc['status']) {
        'pending'      => [],
        'investigating'=> ['pending', 'investigating'],
        'assigned'     => ['pending', 'investigating', 'assigned'],
        'resolved'     => ['pending', 'investigating', 'assigned', 'resolved'],
        'closed'       => ['pending', 'investigating', 'assigned', 'resolved', 'closed'],
        default        => [],
    };

    for ($s = 0; $s < count($history); $s++) {
        $oldStatus = ($s === 0) ? null : $history[$s - 1];
        $newStatus = $history[$s];
        $changedBy = ($newStatus === 'pending') ? $inc['reported_by'] : ($inc['assigned_to'] ?: $inc['reported_by']);
        $remarks   = pick($remarkSets[$newStatus] ?? ['Status updated.']);
        $incDate   = strtotime($inc['date']);
        $daysAfter = $s * mt_rand(1, 5);
        $actionDate = date('Y-m-d H:i:s', $incDate + ($daysAfter * 86400) + mt_rand(0, 43200));

        $sql[] = "INSERT INTO case_status_history (incident_id, old_status, new_status, changed_by, remarks, created_at) VALUES (" .
                 $inc['id'] . ',' .
                 ($oldStatus ? q($oldStatus) : 'NULL') . ',' .
                 q($newStatus) . ',' .
                 $changedBy . ',' .
                 q($remarks) . ',' .
                 q($actionDate) . ");";
        $historyId++;
    }
}
$sql[] = '';

// ── NOTIFICATIONS ───────────────────────────────────────────
$sql[] = '-- ── NOTIFICATIONS (200 records) ─────────────────────────────────';
$sql[] = '';

$notifTypes = ['status_change','assignment','info','warning'];
for ($i = 1; $i <= 200; $i++) {
    $userId     = mt_rand(1, 65);
    $incidentId = mt_rand(1, 350);
    $type       = pick($notifTypes);
    $num        = sprintf('CRM-2026-%04d', $incidentId);

    [$title, $message] = match($type) {
        'status_change' => [
            'Case Status Updated',
            "Your report $num status has been updated."
        ],
        'assignment' => [
            'Case Assigned',
            "Report $num has been assigned to an investigating officer."
        ],
        'warning' => [
            'Security Warning',
            "A security alert has been flagged on report $num. Please review."
        ],
        default => [
            'System Notification',
            "You have a new notification regarding report $num."
        ],
    };

    $isRead  = (mt_rand(1, 100) <= 60) ? 1 : 0;
    $created = randomDate('2026-01-01 00:00:00', '2026-07-14 23:59:59');

    $sql[] = "INSERT INTO notifications (user_id, title, message, type, is_read, incident_id, created_at) VALUES (" .
             $userId . ',' . q($title) . ',' . q($message) . ',' .
             q($type) . ',' . $isRead . ',' . $incidentId . ',' . q($created) . ");";
}
$sql[] = '';

// ── ADMIN LOGS ──────────────────────────────────────────────
$sql[] = '-- ── ADMIN LOGS (80 records) ────────────────────────────────────';
$sql[] = '';

$adminActions = [
    'status_update'    => 'incident',
    'user_update'      => 'user',
    'user_deactivate'  => 'user',
    'user_activate'    => 'user',
    'campaign_update'  => 'system',
    'evidence_review'  => 'evidence',
    'incident_flag'    => 'incident',
    'role_change'      => 'user',
    'password_reset'   => 'user',
];

for ($i = 1; $i <= 80; $i++) {
    $adminId = mt_rand(1, 3);
    $action  = pick(array_keys($adminActions));
    $target  = $adminActions[$action];
    $targetId = ($target === 'system') ? null : mt_rand(1, ($target === 'user') ? 65 : 350);
    $details = json_encode(['action' => $action, 'note' => pick([
        'Routine check','User requested change','Automated system log',
        'Audit trail entry','Suspicious activity flagged','Compliance review',
    ])]);
    $created = randomDate('2026-01-01 00:00:00', '2026-07-14 23:59:59');

    $sql[] = "INSERT INTO admin_logs (user_id, action, target_type, target_id, details, ip_address, created_at) VALUES (" .
             $adminId . ',' . q($action) . ',' . q($target) . ',' .
             ($targetId ?: 'NULL') . ',' . q($details) . ',' .
             q("192.168.1." . mt_rand(10, 250)) . ',' . q($created) . ");";
}
$sql[] = '';

$sql[] = '-- ── SEED COMPLETE ──────────────────────────────────────────────';
$sql[] = '-- Summary:';
$sql[] = "--   Users:           3 admins + 12 police + 50 citizens = 65";
$sql[] = "--   Incidents:       350 reports";
$sql[] = "--   Evidence:        450 files";
$sql[] = "--   Status History:  ~$historyId records";
$sql[] = "--   Notifications:   200 alerts";
$sql[] = "--   Admin Logs:      80 entries";
$sql[] = '';
$sql[] = '-- All passwords: password123';
$sql[] = '';

// ── Output ──────────────────────────────────────────────────
$output = implode("\n", $sql);

if ($isExecute) {
    // Connect to MySQL and execute
    $dbConfig = require __DIR__ . '/../backend/config/database.php';
    try {
        $dsn = "mysql:host={$dbConfig['host']};port={$dbConfig['port']};charset=utf8mb4";
        $pdo = new PDO($dsn, $dbConfig['user'], $dbConfig['pass'], [
            PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION,
        ]);
        $pdo->exec("CREATE DATABASE IF NOT EXISTS {$dbConfig['name']} CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci");
        $pdo->exec("USE {$dbConfig['name']}");

        // Split by semicolons and execute each statement
        $statements = array_filter(array_map('trim', explode(';', $output)));
        $executed = 0;
        foreach ($statements as $stmt) {
            if (empty($stmt) || str_starts_with($stmt, '--')) continue;
            $pdo->exec($stmt);
            $executed++;
        }
        echo "✓ Executed $executed SQL statements successfully.\n";
        echo "✓ Database seeded with realistic Nairobi County crime data.\n";
    } catch (PDOException $e) {
        echo "✗ Database error: " . $e->getMessage() . "\n";
        exit(1);
    }
} else {
    // Write SQL file
    $sqlFile = __DIR__ . '/seed_data.sql';
    file_put_contents($sqlFile, $output);
    echo "✓ Generated " . count($sql) . " SQL lines → $sqlFile\n";
    echo "  Run: mysql -u root -p crime_tracker < $sqlFile\n";
    echo "  Or:  php seed.php --execute\n";
}
