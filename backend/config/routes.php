<?php
/**
 * Route Map  →  [METHOD, URI_pattern, Controller@action, middleware[]]
 *
 * Pattern tokens:
 *   :id   → numeric segment captured as $params['id']
 *   :slug → alphanumeric segment
 */

return [

    // ── Public ──────────────────────────────────────────────
    'POST /api/auth/login'           => ['AuthController@login',          []],
    'POST /api/auth/register'        => ['AuthController@register',       []],
    'POST /api/auth/refresh'         => ['AuthController@refresh',        []],

    // ── Citizen (authenticated) ─────────────────────────────
    'GET  /api/incidents'            => ['IncidentController@index',      ['auth']],
    'POST /api/incidents'            => ['IncidentController@store',      ['auth']],
    'GET  /api/incidents/:id'        => ['IncidentController@show',       ['auth']],
    'POST /api/incidents/:id/evidence'=>['EvidenceController@store',      ['auth']],

    'GET  /api/notifications'        => ['NotificationController@index',  ['auth']],
    'PUT  /api/notifications/:id/read'=>['NotificationController@read',   ['auth']],
    'PUT  /api/notifications/read-all'=> ['NotificationController@readAll',['auth']],

    'GET  /api/user/profile'         => ['AuthController@profile',        ['auth']],
    'PUT  /api/user/profile'         => ['AuthController@updateProfile',  ['auth']],

    // ── Police / Admin ──────────────────────────────────────
    'GET  /api/admin/dashboard'      => ['AdminController@dashboard',     ['auth','rbac:police,admin']],
    'GET  /api/admin/incidents'      => ['AdminController@incidents',     ['auth','rbac:police,admin']],
    'PUT  /api/admin/incidents/:id/status'
                                     => ['IncidentController@updateStatus',['auth','rbac:police,admin']],
    'GET  /api/admin/users'          => ['AdminController@users',         ['auth','rbac:admin']],
    'POST /api/admin/users'          => ['AdminController@createUser',     ['auth','rbac:admin']],
    'PUT  /api/admin/users/:id'      => ['AdminController@updateUser',     ['auth','rbac:admin']],
    'GET  /api/admin/analytics'      => ['AdminController@analytics',     ['auth','rbac:police,admin']],
    'GET  /api/admin/logs'           => ['AdminController@logs',          ['auth','rbac:admin']],

    // ── Stats (public) ──────────────────────────────────────
    'GET  /api/stats'                => ['StatsController@index',         []],
];
