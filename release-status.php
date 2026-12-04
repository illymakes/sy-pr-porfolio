<?php
/** Read-only deployment verification; no content or credentials are returned. */
declare(strict_types=1);
require __DIR__.'/lib/release.php';
header('Content-Type: application/json; charset=utf-8');
header('Cache-Control: private, no-store, max-age=0');
header('X-Content-Type-Options: nosniff');
header('X-Robots-Tag: noindex, nofollow');
try {echo json_encode(['snapshot'=>releaseSnapshot(__DIR__)],JSON_THROW_ON_ERROR);}catch(Throwable $e){http_response_code(503);echo '{"message":"Deployment fingerprint unavailable"}';}
