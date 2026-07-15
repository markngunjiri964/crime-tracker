# Crime Tracker — Nairobi County

A web-based crime reporting and tracking system for Nairobi County, Kenya. Citizens can report incidents, upload evidence, and track case progress. Police and administrators manage cases, assign officers, and generate analytics.

## Tech Stack

| Layer      | Technology                                              |
|------------|---------------------------------------------------------|
| Backend    | PHP 8.1+ (MVC, no framework)                            |
| Database   | MySQL 8.0+ (InnoDB, UTF8MB4)                            |
| Frontend   | Vanilla JavaScript, HTML5, CSS3                         |
| Maps       | Leaflet.js (OpenStreetMap tiles)                        |
| Charts     | Chart.js                                                |
| Auth       | JWT (bcrypt passwords, ARGON2ID for new registrations)  |
| Server     | PHP built-in or Apache/Nginx                            |

## Quick Start

```bash
# 1. Clone the project
git clone <repo-url> crime-tracker
cd crime-tracker

# 2. Configure database
cp backend/config/database.php.example backend/config/database.php
# Edit database.php with your MySQL credentials

# 3. Import schema and seed data
mysql -u root -p < database/schema.sql
mysql -u root -p < database/seed_data.sql

# 4. Start the backend
cd backend/public
php -S localhost:8000

# 5. Open the frontend
# Serve frontend/ with any HTTP server or open index.html directly
```

## Directory Structure

```
crime-tracker/
├── backend/
│   ├── app/
│   │   ├── controllers/     # Auth, Incident, Admin, Evidence, Notification, Stats
│   │   ├── helpers/         # JWT, Response, Validator
│   │   ├── middleware/      # Auth, RBAC, RateLimiter
│   │   └── models/         # User, Incident, Evidence, Notification, AdminLog, CaseHistory
│   ├── config/
│   │   ├── app.php         # App settings (JWT, uploads, rate limits)
│   │   └── database.php    # MySQL connection
│   └── public/
│       ├── index.php       # Front controller
│       └── .htaccess       # Apache rewrite rules
├── database/
│   ├── schema.sql          # Full schema (8 tables)
│   ├── seed_data.sql       # 65 users, 350 incidents, 450+ evidence records
│   ├── seed.php            # PHP seed script
│   └── gen_seed.py         # Seed data generator
├── frontend/
│   ├── admin/              # Admin dashboard, user management
│   └── citizen/            # Incident reporting, profile
├── docs/                   # User manual, credentials guide
└── tests/
    ├── api_test.sh         # cURL API endpoint test suite
    └── seed_test.php       # Seed data integrity verifier
```

## Test Accounts

All accounts use password: `password123`

| Role    | Email                     | ID Number  | Station              |
|---------|---------------------------|------------|----------------------|
| Admin   | admin@nairobi.go.ke       | admin001   | —                    |
| Admin   | deputy.admin@nairobi.go.ke| admin002   | —                    |
| Admin   | sysadmin@nairobi.go.ke    | admin003   | —                    |
| Police  | james.ouma@nps.go.ke      | PC00101    | Buruburu Police Station |
| Police  | grace.wanjiru@nps.go.ke   | PC00102    | Dandora Police Station |
| Police  | peter.otieno@nps.go.ke    | PC00103    | Umoja Police Post    |
| Citizen | lydia.wambui@gmail.com    | 34882305   | —                    |
| Citizen | elizabeth.owino@gmail.com | 14682115   | —                    |

50 citizens are seeded. All users can log in with the password above.

## API Endpoints

### Public
| Method | Endpoint            | Description        |
|--------|---------------------|--------------------|
| GET    | /api/stats          | Public statistics  |
| POST   | /api/auth/login     | Login              |
| POST   | /api/auth/register  | Register (citizen) |

### Authenticated (Citizen)
| Method | Endpoint                         | Description              |
|--------|----------------------------------|--------------------------|
| GET    | /api/user/profile                | Get profile              |
| PUT    | /api/user/profile                | Update profile           |
| GET    | /api/incidents                   | List my incidents        |
| POST   | /api/incidents                   | Report incident          |
| GET    | /api/incidents/:id               | View incident detail     |
| POST   | /api/incidents/:id/evidence      | Upload evidence          |
| GET    | /api/notifications               | List notifications       |

### Police / Admin
| Method | Endpoint                      | Access         | Description              |
|--------|-------------------------------|----------------|--------------------------|
| GET    | /api/admin/dashboard          | police, admin  | Dashboard stats          |
| GET    | /api/admin/incidents          | police, admin  | List all incidents       |
| PUT    | /api/admin/incidents/:id/status | police, admin | Update incident status   |
| GET    | /api/admin/analytics          | police, admin  | Analytics data           |
| GET    | /api/admin/users              | admin          | User management          |
| PUT    | /api/admin/users/:id          | admin          | Update user              |
| GET    | /api/admin/logs               | admin          | Audit logs               |

## Documentation

- [User Manual](docs/user-manual.md) — detailed usage guide

## License

MIT

## Author

**Muiru Delon Wanjira** — CIT-221-041/2022
