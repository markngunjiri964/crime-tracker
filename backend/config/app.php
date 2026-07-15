<?php
/**
 * Application Configuration
 */

return [
    'name'            => 'Crime Tracker — Nairobi County',
    'version'         => '1.0.0',
    'url'             => getenv('APP_URL') ?: 'http://localhost:8000',
    'frontend_url'    => getenv('FRONTEND_URL') ?: 'http://localhost:8080',

    // JWT
    'jwt_secret'      => getenv('JWT_SECRET') ?: 'crime-tracker-dev-secret-change-in-production',
    'jwt_expiry'      => 900,        // 15 minutes (access token)
    'jwt_refresh_expiry' => 604800,  // 7 days  (refresh token)

    // Rate limiting
    'rate_limit_auth'    => 10,   // requests per minute
    'rate_limit_api'     => 60,
    'rate_limit_window'  => 60,   // seconds

    // Uploads
    'upload_max_size'    => 10 * 1024 * 1024, // 10 MB
    'upload_allowed_types'=> [
        'image/jpeg', 'image/png', 'image/webp',
        'video/mp4', 'video/quicktime',
        'application/pdf',
    ],

    // Pagination
    'per_page'         => 20,

    // Nairobi County bounds (approx)
    'nairobi_lat_min'  => -1.4413,
    'nairobi_lat_max'  => -1.1611,
    'nairobi_lng_min'  => 36.5900,
    'nairobi_lng_max'  => 37.1000,
];
