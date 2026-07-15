#!/usr/bin/env python3
"""
Crime Tracker — Database Seeder (Python)

Generates realistic Nairobi County crime data seed SQL file.
Output: database/seed_data.sql

Usage:
    python gen_seed.py
    mysql -u root -p crime_tracker < database/seed_data.sql
"""

import json
import random
import secrets
from datetime import datetime, timedelta

random.seed(42)

PASSWORD_HASH = "$2y$10$92IXUNpkjO0rOQ5byMi.Ye4oKoEa3Ro9llC/.og/at2.uheWG/igi"


def q(s):
    """SQL-escape a string value (including NULL handling)."""
    if s is None:
        return "NULL"
    return "'" + str(s).replace("'", "''") + "'"


def random_date(from_date, to_date):
    f = int(from_date.timestamp())
    t = int(to_date.timestamp())
    return datetime.fromtimestamp(random.randint(f, t))


def pick(arr):
    return random.choice(arr)


def weighted_pick(weight_map):
    total = sum(weight_map.values())
    r = random.randint(1, total)
    cum = 0
    for val, w in weight_map.items():
        cum += w
        if r <= cum:
            return val
    return list(weight_map.keys())[-1]


# ── Data pools ──────────────────────────────────────────────

ESTATES = {
    "Buruburu": {"lat": -1.2833, "lng": 36.8833},
    "Umoja": {"lat": -1.2810, "lng": 36.8900},
    "Dandora": {"lat": -1.2630, "lng": 36.8900},
    "Kariobangi": {"lat": -1.2680, "lng": 36.8750},
    "Donholm": {"lat": -1.2900, "lng": 36.8920},
    "Kahawa": {"lat": -1.1980, "lng": 36.9300},
    "Roysambu": {"lat": -1.2230, "lng": 36.8900},
    "Kasarani": {"lat": -1.2280, "lng": 36.8900},
    "Mathare": {"lat": -1.2600, "lng": 36.8580},
    "Huruma": {"lat": -1.2550, "lng": 36.8600},
    "Kawangware": {"lat": -1.2870, "lng": 36.7470},
    "Langata": {"lat": -1.3450, "lng": 36.7830},
    "Westlands": {"lat": -1.2670, "lng": 36.8030},
    "CBD": {"lat": -1.2864, "lng": 36.8172},
    "Eastleigh": {"lat": -1.2630, "lng": 36.8530},
}

CATEGORIES = {
    "theft": 25,
    "assault": 15,
    "burglary": 15,
    "robbery": 12,
    "vandalism": 5,
    "fraud": 8,
    "drug_offence": 6,
    "domestic_violence": 5,
    "traffic_offence": 4,
    "missing_person": 2,
    "homicide": 1,
    "other": 2,
}

STATUSES = {
    "pending": 10,
    "investigating": 25,
    "assigned": 30,
    "resolved": 25,
    "closed": 10,
}
PRIORITIES = {"low": 20, "medium": 40, "high": 30, "critical": 10}

DESCRIPTION_TEMPLATES = {
    "theft": [
        "Mobile phone snatched while walking along {estate} road near the shopping centre.",
        "Bag stolen from outside a shop in {estate} market area.",
        "Bicycle stolen from outside a residence in {estate}.",
        "Pickpocketing incident at {estate} bus stage — wallet and phone taken.",
        "Shop break-in at {estate} — merchandise worth KES 45,000 stolen.",
        "Vehicle side mirror stolen while parked near {estate} primary school.",
        "Laundry stolen from clothesline at a residence in {estate}.",
        "Phone stolen during a boda-boda ride through {estate}.",
    ],
    "assault": [
        "Physical altercation between two men at a bar in {estate}.",
        "Woman assaulted by neighbor during a dispute over parking space in {estate}.",
        "Teenager beaten by unknown persons near {estate} playground.",
        "Assault during a football match at {estate} sports ground.",
        "Road rage incident — driver punched another motorist near {estate}.",
        "Domestic dispute turned physical in {estate} apartment block.",
    ],
    "burglary": [
        "House broken into while family was away in {estate}. Electronics and cash stolen.",
        "Apartment ransacked overnight in {estate} — jewellery and laptop taken.",
        "Break-in at a workshop in {estate} — tools worth KES 80,000 stolen.",
        "Back door forced open at a residence in {estate}. Safe containing documents taken.",
        "Burglary attempt at {estate} pharmacy — alarm triggered, suspects fled.",
    ],
    "robbery": [
        "Armed robbery at an M-Pesa shop in {estate} — KES 120,000 stolen.",
        "Motorcycle rider robbed at gunpoint near {estate} junction.",
        "Group of three robbers targeted a pedestrian in {estate} — phone and wallet taken.",
        "Cash-in-transit guard attacked near {estate} — partial loot recovered.",
        "Robbery at a petrol station in {estate} during late night shift.",
    ],
    "vandalism": [
        "Street lights vandalized along {estate} main road.",
        "Graffiti spray-painted on a church wall in {estate}.",
        "Water pipes damaged by unknown persons in {estate} estate.",
        "Public bus shelter glass shattered in {estate}.",
    ],
    "fraud": [
        "Fake M-Pesa agent defrauded residents of KES 35,000 in {estate}.",
        "Identity theft — victim discovered unauthorized loans in {estate}.",
        "Online marketplace fraud — paid for goods never delivered, {estate}.",
        "Forged title deed scam targeting elderly residents in {estate}.",
        "SIM swap fraud — victim lost M-Pesa balance of KES 28,000 in {estate}.",
    ],
    "drug_offence": [
        "Suspected drug dealing operation raided in {estate} — arrests made.",
        "Cannabis found during a stop-and-search in {estate}.",
        "Suspected heroin den identified in {estate} backstreet.",
        "Drug packaging materials found near {estate} primary school.",
    ],
    "domestic_violence": [
        "Report of ongoing domestic abuse at a residence in {estate}.",
        "Woman seeking protection order against husband in {estate}.",
        "Child welfare concern — reports of neglect in {estate} household.",
        "Verbal threats and intimidation reported in {estate} apartment.",
    ],
    "traffic_offence": [
        "Hit-and-run incident near {estate} junction — pedestrian injured.",
        "Reckless driving reported on {estate} main road.",
        "Drunk driving checkpoint — driver arrested near {estate}.",
        "Matatu involved in a minor collision at {estate} roundabout.",
    ],
    "missing_person": [
        "14-year-old girl last seen at {estate} market — family concerned.",
        "Elderly man with dementia missing from {estate} residence.",
        "College student failed to return home to {estate} for 3 days.",
    ],
    "homicide": [
        "Body found in an abandoned building in {estate} — circumstances under investigation.",
        "Fatal stabbing reported near {estate} nightlife area.",
    ],
    "other": [
        "Noise complaint from a construction site in {estate}.",
        "Stray dog pack terrorizing residents in {estate}.",
        "Unauthorized gathering at {estate} park — public order concern.",
    ],
}

FIRST_NAMES = [
    "James",
    "Mary",
    "John",
    "Grace",
    "Peter",
    "Faith",
    "Joseph",
    "Joyce",
    "Daniel",
    "Agnes",
    "David",
    "Jane",
    "Michael",
    "Sarah",
    "Charles",
    "Alice",
    "Patrick",
    "Elizabeth",
    "George",
    "Margaret",
    "Samuel",
    "Rose",
    "Benjamin",
    "Lily",
    "Diana",
    "Andrew",
    "Nancy",
    "Stephen",
    "Hannah",
    "Paul",
    "Catherine",
    "Francis",
    "Martha",
    "Ibrahim",
    "Esther",
    "Kevin",
    "Ruth",
    "Brian",
    "Deborah",
    "Anthony",
    "Lydia",
    "Kennedy",
    "Evelyn",
    "Martin",
    "Caroline",
    "Julius",
    "Janet",
    "Emmanuel",
    "Sandra",
    "Elijah",
    "Rebecca",
    "Isaiah",
    "Naomi",
    "Philip",
    "Vanessa",
    "Hosea",
    "Sylvia",
    "Isaac",
    "Priscilla",
]

LAST_NAMES = [
    "Mwangi",
    "Wanjiru",
    "Odhiambo",
    "Akinyi",
    "Kamau",
    "Njeri",
    "Onyango",
    "Wambui",
    "Mutua",
    "Njoki",
    "Otieno",
    "Achieng",
    "Kimani",
    "Muthoni",
    "Ouma",
    "Owino",
    "Njuguna",
    "Juma",
    "Kariuki",
    "Nyambura",
    "Kamotho",
    "Wairimu",
    "Opiyo",
    "Adhiambo",
    "Wachira",
    "Wanjiku",
    "Ogutu",
    "Omollo",
    "Gichuru",
    "Atieno",
    "Njoroge",
    "Mwende",
    "Okeyo",
    "Chebet",
    "Macharia",
    "Waceke",
    "Okoth",
    "Auma",
    "Irungu",
    "Awino",
    "Mburu",
    "Ndegwa",
    "Odhiambo",
    "Nyokabi",
    "Maina",
    "Adhiambo",
    "Kiptoo",
    "Jepkoech",
    "Mwangangi",
    "Nafula",
]

STATIONS = [
    "Buruburu Police Station",
    "Umoja Police Post",
    "Dandora Police Station",
    "Kariobangi Police Station",
    "Kasarani Police Station",
    "Mathare Police Station",
    "Central Police Station",
    "Eastleigh Police Station",
    "Kilimani Police Station",
    "Westlands Police Station",
]

REMARK_SETS = {
    "investigating": [
        "Case assigned to investigating officer.",
        "Initial assessment complete. Investigation underway.",
        "Witness statements being collected.",
        "Scene of crime visited and documented.",
        "Evidence gathered and submitted for analysis.",
    ],
    "assigned": [
        "Case assigned to officer for follow-up.",
        "Investigation report received. Case assigned for action.",
        "Additional evidence required. Case reassigned.",
    ],
    "resolved": [
        "Suspect identified and arrested.",
        "Investigation complete. Case resolved.",
        "Mediation between parties successful.",
        "Property recovered and returned to owner.",
        "Case resolved through community policing initiative.",
    ],
    "closed": [
        "Case closed — insufficient evidence to proceed.",
        "Case closed — complainant withdrew complaint.",
        "Case closed after court verdict.",
        "Administrative closure — duplicate report.",
    ],
}

EVIDENCE_TYPES = ["image/jpeg", "image/png", "video/mp4", "application/pdf"]
EVIDENCE_EXTS = ["jpg", "png", "mp4", "pdf"]
EVIDENCE_NAMES = [
    "scene_photo",
    "damage_evidence",
    "victim_statement",
    "suspect_photo",
    "location_photo",
    "injury_photo",
    "property_photo",
    "incident_scene",
    "cctv_screenshot",
    "witness_photo",
    "vehicle_damage",
    "document_scan",
]

NOTIF_TYPES = ["status_change", "assignment", "info", "warning"]

ADMIN_ACTIONS = {
    "status_update": "incident",
    "user_update": "user",
    "user_deactivate": "user",
    "user_activate": "user",
    "campaign_update": "system",
    "evidence_review": "evidence",
    "incident_flag": "incident",
    "role_change": "user",
    "password_reset": "user",
}

ADMIN_NOTE_OPTIONS = [
    "Routine check",
    "User requested change",
    "Automated system log",
    "Audit trail entry",
    "Suspicious activity flagged",
    "Compliance review",
]

# ── Build SQL ──────────────────────────────────────────────

sql = []
sql.append("-- ===========================================================")
sql.append("-- Crime Tracker — Seed Data")
sql.append(f"-- Generated: {datetime.now().strftime('%Y-%m-%d %H:%M:%S')}")
sql.append("-- ===========================================================")
sql.append("")
sql.append("USE crime_tracker;")
sql.append("")
sql.append("SET FOREIGN_KEY_CHECKS = 0;")
sql.append("TRUNCATE TABLE rate_limits;")
sql.append("TRUNCATE TABLE admin_logs;")
sql.append("TRUNCATE TABLE notifications;")
sql.append("TRUNCATE TABLE case_status_history;")
sql.append("TRUNCATE TABLE evidence;")
sql.append("TRUNCATE TABLE incidents;")
sql.append("TRUNCATE TABLE users;")
sql.append("SET FOREIGN_KEY_CHECKS = 1;")
sql.append("")

# ── USERS ──────────────────────────────────────────────────
sql.append("-- ── USERS ──────────────────────────────────────────────────────")
sql.append("")

# Admins
admins = [
    ("admin001", "ICT Director", "admin@nairobi.go.ke", "0722000001"),
    ("admin002", "Deputy Director", "deputy.admin@nairobi.go.ke", "0722000002"),
    ("admin003", "System Admin", "sysadmin@nairobi.go.ke", "0722000003"),
]

for id_num, name, email, phone in admins:
    sql.append(
        "INSERT INTO users (id_number, full_name, email, phone, password_hash, role, station) VALUES ("
        f"{q(id_num)},{q(name)},{q(email)},{q(phone)},{q(PASSWORD_HASH)},'admin',NULL);"
    )
sql.append("")

# Police
police = [
    (
        "PC00101",
        "Inspector James Ouma",
        "james.ouma@nps.go.ke",
        "0733000001",
        "Buruburu Police Station",
    ),
    (
        "PC00102",
        "Sergeant Grace Wanjiru",
        "grace.wanjiru@nps.go.ke",
        "0733000002",
        "Dandora Police Station",
    ),
    (
        "PC00103",
        "Constable Peter Otieno",
        "peter.otieno@nps.go.ke",
        "0733000003",
        "Umoja Police Post",
    ),
    (
        "PC00104",
        "Inspector Alice Mwangi",
        "alice.mwangi@nps.go.ke",
        "0733000004",
        "Kariobangi Police Station",
    ),
    (
        "PC00105",
        "Sergeant Joseph Kimani",
        "joseph.kimani@nps.go.ke",
        "0733000005",
        "Kasarani Police Station",
    ),
    (
        "PC00106",
        "Constable Faith Achieng",
        "faith.achieng@nps.go.ke",
        "0733000006",
        "Mathare Police Station",
    ),
    (
        "PC00107",
        "Inspector Samuel Njoroge",
        "samuel.njoroge@nps.go.ke",
        "0733000007",
        "Central Police Station",
    ),
    (
        "PC00108",
        "Sergeant Agnes Wambui",
        "agnes.wambui@nps.go.ke",
        "0733000008",
        "Eastleigh Police Station",
    ),
    (
        "PC00109",
        "Constable Daniel Onyango",
        "daniel.onyango@nps.go.ke",
        "0733000009",
        "Kilimani Police Station",
    ),
    (
        "PC00110",
        "Inspector Sarah Nyambura",
        "sarah.nyambura@nps.go.ke",
        "0733000010",
        "Westlands Police Station",
    ),
    (
        "PC00111",
        "Sergeant Charles Kamau",
        "charles.kamau@nps.go.ke",
        "0733000011",
        "Buruburu Police Station",
    ),
    (
        "PC00112",
        "Constable Elizabeth Juma",
        "elizabeth.juma@nps.go.ke",
        "0733000012",
        "Dandora Police Station",
    ),
]

for id_num, name, email, phone, station in police:
    sql.append(
        "INSERT INTO users (id_number, full_name, email, phone, password_hash, role, station) VALUES ("
        f"{q(id_num)},{q(name)},{q(email)},{q(phone)},{q(PASSWORD_HASH)},'police',{q(station)});"
    )
sql.append("")

# Citizens (50)
sql.append("-- Citizens (50 accounts)")
for i in range(1, 51):
    fn = pick(FIRST_NAMES)
    ln = pick(LAST_NAMES)
    suffix = str(i) if i > 10 else ""
    email = f"{fn.lower()}.{ln.lower()}{suffix}@gmail.com"
    phone = "07" + str(random.randint(10000000, 99999999))
    id_num = str(random.randint(10000000, 39999999))

    sql.append(
        "INSERT INTO users (id_number, full_name, email, phone, password_hash, role, station) VALUES ("
        f"{q(id_num)},{q(f'{fn} {ln}')},{q(email)},{q(phone)},{q(PASSWORD_HASH)},'citizen',NULL);"
    )
sql.append("")

# ── INCIDENTS (350) ────────────────────────────────────────
sql.append("-- ── INCIDENTS (350 reports) ─────────────────────────────────────")
sql.append("")

incidents = []
from_date = datetime(2025, 9, 1, 0, 0, 0)
to_date = datetime(2026, 7, 14, 23, 59, 59)

estate_names = list(ESTATES.keys())

for i in range(1, 351):
    estate_key = pick(estate_names)
    estate = ESTATES[estate_key]
    category = weighted_pick(CATEGORIES)
    status = weighted_pick(STATUSES)
    priority = weighted_pick(PRIORITIES)

    desc = pick(DESCRIPTION_TEMPLATES[category])
    desc = desc.replace("{estate}", estate_key)

    date_inc = random_date(from_date, to_date)
    num = f"CRM-2026-{i:04d}"
    reported_by = random.randint(16, 65)
    is_anon = 1 if random.randint(1, 100) <= 15 else 0
    station = pick(STATIONS)

    lat = round(estate["lat"] + random.uniform(-0.005, 0.005), 8)
    lng = round(estate["lng"] + random.uniform(-0.005, 0.005), 8)

    assigned_to = None
    if status in ("assigned", "resolved", "closed", "investigating"):
        assigned_to = random.randint(4, 15)

    sql.append(
        "INSERT INTO incidents (incident_number, category, description, date_of_incident, "
        "latitude, longitude, location_name, status, priority, is_anonymous, reported_by, assigned_to, station) VALUES ("
        f"{q(num)},{q(category)},{q(desc)},{q(date_inc.strftime('%Y-%m-%d %H:%M:%S'))},"
        f"{lat},{lng},{q(f'{estate_key} Estate, Nairobi')},"
        f"{q(status)},{q(priority)},{is_anon},"
        f"{reported_by},{'NULL' if assigned_to is None else assigned_to},{q(station)});"
    )

    incidents.append(
        {
            "id": i,
            "number": num,
            "category": category,
            "status": status,
            "reported_by": reported_by,
            "assigned_to": assigned_to,
            "date": date_inc,
        }
    )
sql.append("")

# ── EVIDENCE (450) ─────────────────────────────────────────
sql.append("-- ── EVIDENCE (450 records) ────────────────────────────────────")
sql.append("")

for i in range(1, 451):
    incident_id = random.randint(1, 350)
    type_idx = random.randint(0, 3)
    file_type = EVIDENCE_TYPES[type_idx]
    ext = EVIDENCE_EXTS[type_idx]
    name = f"{pick(EVIDENCE_NAMES)}_{i}.{ext}"
    hex_name = secrets.token_hex(8)
    stored = f"{hex_name}.{ext}"
    file_size = (
        random.randint(500000, 5000000)
        if ext == "mp4"
        else random.randint(50000, 2000000)
    )
    uploaded_by = incidents[incident_id - 1]["reported_by"]

    sql.append(
        "INSERT INTO evidence (incident_id, file_path, file_name, file_type, file_size, uploaded_by) VALUES ("
        f"{incident_id},{q(f'storage/uploads/evidence/{stored}')},"
        f"{q(name)},{q(file_type)},{file_size},{uploaded_by});"
    )
sql.append("")

# ── CASE STATUS HISTORY ────────────────────────────────────
sql.append("-- ── CASE STATUS HISTORY ─────────────────────────────────────────")
sql.append("")

history_count = 1
for inc in incidents:
    status_chain = {
        "pending": [],
        "investigating": ["pending", "investigating"],
        "assigned": ["pending", "investigating", "assigned"],
        "resolved": ["pending", "investigating", "assigned", "resolved"],
        "closed": ["pending", "investigating", "assigned", "resolved", "closed"],
    }.get(inc["status"], [])

    for s_idx, new_status in enumerate(status_chain):
        old_status = None if s_idx == 0 else status_chain[s_idx - 1]
        if new_status == "pending":
            changed_by = inc["reported_by"]
        else:
            changed_by = (
                inc["assigned_to"]
                if inc["assigned_to"] is not None
                else inc["reported_by"]
            )

        remarks = pick(REMARK_SETS.get(new_status, ["Status updated."]))
        days_after = (s_idx + 1) * random.randint(1, 5)
        action_date = inc["date"] + timedelta(
            days=days_after, seconds=random.randint(0, 43200)
        )

        sql.append(
            "INSERT INTO case_status_history (incident_id, old_status, new_status, changed_by, remarks, created_at) VALUES ("
            f"{inc['id']},{q(old_status)},{q(new_status)},"
            f"{changed_by},{q(remarks)},{q(action_date.strftime('%Y-%m-%d %H:%M:%S'))});"
        )
        history_count += 1
sql.append("")

# ── NOTIFICATIONS (200) ────────────────────────────────────
sql.append("-- ── NOTIFICATIONS (200 records) ─────────────────────────────────")
sql.append("")

notif_from = datetime(2026, 1, 1, 0, 0, 0)
notif_to = datetime(2026, 7, 14, 23, 59, 59)

for i in range(1, 201):
    user_id = random.randint(1, 65)
    incident_id = random.randint(1, 350)
    notif_type = pick(NOTIF_TYPES)
    num = f"CRM-2026-{incident_id:04d}"

    if notif_type == "status_change":
        title = "Case Status Updated"
        message = f"Your report {num} status has been updated."
    elif notif_type == "assignment":
        title = "Case Assigned"
        message = f"Report {num} has been assigned to an investigating officer."
    elif notif_type == "warning":
        title = "Security Warning"
        message = f"A security alert has been flagged on report {num}. Please review."
    else:
        title = "System Notification"
        message = f"You have a new notification regarding report {num}."

    is_read = 1 if random.randint(1, 100) <= 60 else 0
    created = random_date(notif_from, notif_to)

    sql.append(
        "INSERT INTO notifications (user_id, title, message, type, is_read, incident_id, created_at) VALUES ("
        f"{user_id},{q(title)},{q(message)},{q(notif_type)},{is_read},{incident_id},{q(created.strftime('%Y-%m-%d %H:%M:%S'))});"
    )
sql.append("")

# ── ADMIN LOGS (80) ────────────────────────────────────────
sql.append("-- ── ADMIN LOGS (80 records) ────────────────────────────────────")
sql.append("")

for i in range(1, 81):
    admin_id = random.randint(1, 3)
    action = pick(list(ADMIN_ACTIONS.keys()))
    target = ADMIN_ACTIONS[action]
    target_id = None
    if target == "system":
        target_id = None
    elif target == "user":
        target_id = random.randint(1, 65)
    else:
        target_id = random.randint(1, 350)

    details = {"action": action, "note": pick(ADMIN_NOTE_OPTIONS)}
    details_json = json.dumps(details, ensure_ascii=False)
    created = random_date(notif_from, notif_to)
    ip = f"192.168.1.{random.randint(10, 250)}"

    sql.append(
        "INSERT INTO admin_logs (user_id, action, target_type, target_id, details, ip_address, created_at) VALUES ("
        f"{admin_id},{q(action)},{q(target)},"
        f"{'NULL' if target_id is None else target_id},{q(details_json)},"
        f"{q(ip)},{q(created.strftime('%Y-%m-%d %H:%M:%S'))});"
    )
sql.append("")

# ── Footer comments ────────────────────────────────────────
sql.append("-- ── SEED COMPLETE ──────────────────────────────────────────────")
sql.append("-- Summary:")
sql.append("--   Users:           3 admins + 12 police + 50 citizens = 65")
sql.append("--   Incidents:       350 reports")
sql.append("--   Evidence:        450 files")
sql.append(f"--   Status History:  ~{history_count - 1} records")
sql.append("--   Notifications:   200 alerts")
sql.append("--   Admin Logs:      80 entries")
sql.append("")
sql.append("-- All passwords: password123")
sql.append("")

# ── Write output ───────────────────────────────────────────
output_file = "/home/iostream/projects/crime-tracker/database/seed_data.sql"
with open(output_file, "w") as f:
    f.write("\n".join(sql))

print(f"✓ Generated {len(sql)} SQL lines → {output_file}")
print(f"  Run: mysql -u root -p crime_tracker < {output_file}")
