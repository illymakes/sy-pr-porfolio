<?php
/** Preview-only bridge to Pages CMS. No token, repository selector or branch selector in the browser. */
declare(strict_types=1);
ini_set('display_errors', '0');
header('Content-Type: application/json; charset=utf-8');
header('Cache-Control: private, no-store, max-age=0');
header('X-Robots-Tag: noindex, nofollow');
header('X-Content-Type-Options: nosniff');

function respond(int $status, array $payload): void {
    http_response_code($status); echo json_encode($payload, JSON_UNESCAPED_SLASHES); exit;
}
function fail(int $status, string $message): void { respond($status, ['message'=>$message]); }

// The config is a sibling of public_html, never in the deployed Git repository.
// The branch is pinned in code for this migration; switch to preview when that branch is established.
const PREVIEW_HOST = 'preview.shannonyardley.com';
const PREVIEW_BRANCH = 'dev';
const CMS_BASE = 'https://app.pagescms.org/api/v1';
const CONFIG_NAME = 'shannon-design-editor.private.json';

/** HTTPS requests only; never follow redirects or leak the credential to another host. */
function httpsRequest(string $url, string $method, array $headers, ?string $body = null): array {
    if (function_exists('curl_init')) {
        $ch = curl_init($url);
        curl_setopt_array($ch, [CURLOPT_RETURNTRANSFER=>true, CURLOPT_FOLLOWLOCATION=>false,
            CURLOPT_CONNECTTIMEOUT=>7, CURLOPT_TIMEOUT=>20, CURLOPT_CUSTOMREQUEST=>$method,
            CURLOPT_HTTPHEADER=>$headers, CURLOPT_SSL_VERIFYPEER=>true, CURLOPT_SSL_VERIFYHOST=>2]);
        if ($body !== null) curl_setopt($ch, CURLOPT_POSTFIELDS, $body);
        $data = curl_exec($ch); $status = (int)curl_getinfo($ch, CURLINFO_HTTP_CODE); curl_close($ch);
        if ($data === false || $status === 0) throw new RuntimeException('Upstream connection failed');
    } else {
        $opts = ['http'=>['method'=>$method,'header'=>implode("\r\n",$headers),'ignore_errors'=>true,'follow_location'=>0,'max_redirects'=>0,'timeout'=>20],
            'ssl'=>['verify_peer'=>true,'verify_peer_name'=>true]];
        if ($body !== null) $opts['http']['content'] = $body;
        $data = @file_get_contents($url, false, stream_context_create($opts));
        if ($data === false || empty($http_response_header[0]) || !preg_match('~^HTTP/\S+\s+(\d{3})~',$http_response_header[0],$m)) throw new RuntimeException('Upstream connection failed');
        $status=(int)$m[1];
    }
    if (strlen((string)$data)>1024*1024) throw new RuntimeException('Unexpected upstream response size');
    return [$status,(string)$data];
}
function b64url(string $encoded): string {
    if (!preg_match('/^[A-Za-z0-9_-]+$/D',$encoded)) throw new RuntimeException('Malformed JWT');
    $value=base64_decode(strtr($encoded,'-_','+/'),true); if ($value===false) throw new RuntimeException('Malformed JWT'); return $value;
}
/** Validate claims and signature. Use the team's trusted public certs, never a token-supplied key URL. */
function verifyAccess(string $jwt, string $issuer, string $audience, array $emails, array $certs, ?int $now = null): string {
    if (strlen($jwt)>16000 || substr_count($jwt,'.')!==2) throw new RuntimeException('Missing or malformed assertion');
    [$h,$p,$s]=explode('.',$jwt);
    $header=json_decode(b64url($h),true,16,JSON_THROW_ON_ERROR); $claims=json_decode(b64url($p),true,16,JSON_THROW_ON_ERROR);
    if (!is_array($header)||!is_array($claims)||($header['alg']??null)!=='RS256'||!is_string($header['kid']??null)) throw new RuntimeException('Unexpected signing algorithm');
    $now=$now??time(); $aud=$claims['aud']??[]; if(is_string($aud))$aud=[$aud];
    if (($claims['iss']??null)!==$issuer || !is_array($aud) || !in_array($audience,$aud,true) || !is_int($claims['exp']??null) || $claims['exp']<=$now || (isset($claims['nbf'])&&(!is_int($claims['nbf'])||$claims['nbf']>$now)) || (isset($claims['iat'])&&(!is_int($claims['iat'])||$claims['iat']>$now+60))) throw new RuntimeException('Invalid assertion claims');
    $email=$claims['email']??null;
    if (!is_string($email)||!in_array(strtolower($email),array_map('strtolower',$emails),true)) throw new RuntimeException('Unapproved email');
    $key=null;
    foreach (($certs['public_certs']??[]) as $cert) {
        if (is_array($cert)&&($cert['kid']??null)===$header['kid']&&is_string($cert['cert']??null)) { $key=@openssl_pkey_get_public($cert['cert']); break; }
    }
    if (!$key || openssl_verify($h.'.'.$p,b64url($s),$key,OPENSSL_ALGO_SHA256)!==1) throw new RuntimeException('Invalid assertion signature');
    return strtolower($email);
}
function auth(array $cfg): string {
    $jwt=$_SERVER['HTTP_CF_ACCESS_JWT_ASSERTION']??'';
    if (!is_string($jwt)||strlen($jwt)<20||strlen($jwt)>16000||substr_count($jwt,'.')!==2) fail(403,'A valid Cloudflare Access login is required.');
    try {
        [$status,$raw]=httpsRequest($cfg['team_domain'].'/cdn-cgi/access/certs','GET',['Accept: application/json']);
        if($status!==200)throw new RuntimeException('Could not retrieve signing keys');
        $certs=json_decode($raw,true,32,JSON_THROW_ON_ERROR);
        return verifyAccess($jwt,$cfg['team_domain'],$cfg['audience'],$cfg['allowed_emails'],$certs);
    } catch(Throwable $e) { fail(403,'Cloudflare login could not be verified. Sign in again or check the editor configuration.'); }
}
function validateConfig(array $cfg): bool {
    return is_string($cfg['team_domain']??null) && preg_match('~^https://[a-z0-9-]+\.cloudflareaccess\.com$~D',$cfg['team_domain'])===1
        && is_string($cfg['audience']??null) && preg_match('/^[a-fA-F0-9]{64}$/D',$cfg['audience'])===1
        && is_string($cfg['repository_id']??null) && preg_match('/^[0-9]{1,20}$/D',$cfg['repository_id'])===1
        && is_string($cfg['pagescms_token']??null) && strlen($cfg['pagescms_token'])>=20 && strlen($cfg['pagescms_token'])<=1024 && preg_match('/^[!-~]+$/D',$cfg['pagescms_token'])===1
        && is_array($cfg['allowed_emails']??null) && count($cfg['allowed_emails'])>0 && count($cfg['allowed_emails'])<=10 && count(array_filter($cfg['allowed_emails'],fn($v)=>is_string($v)&&filter_var($v,FILTER_VALIDATE_EMAIL)))===count($cfg['allowed_emails']);
}
function normalizedDesign($value): array {
    $scopes=['global','home','about','portfolio','skills','contact'];
    $colors=['primary','accent','background','surface','alternate','text','muted','heading','border','on_primary','on_accent','header_background','header_text','nav_background','nav_text','footer_background','footer_text','hero_text'];
    $fonts=['inherit','Playfair Display','Inter','DM Sans','Lora','Montserrat','Poppins','Source Sans 3','Work Sans','Roboto','Open Sans','Raleway','Cormorant Garamond'];
    if (!is_array($value)||array_diff(array_keys($value),array_merge($scopes,['saved_schemes']))||array_diff($scopes,array_keys($value)))throw new InvalidArgumentException('Invalid design scopes');
    $clean=[];
    foreach ($scopes as $scope) {
        $entry=$value[$scope];
        if(!is_array($entry)||array_diff(array_keys($entry),$scope==='home'?['palette','typography','hero_framing']:['palette','typography'])||!is_array($entry['palette']??null)||!is_array($entry['typography']??null)||array_diff(array_keys($entry['palette']),$colors)||array_diff(array_keys($entry['typography']),['heading_font','body_font']))throw new InvalidArgumentException('Invalid design fields');
        $clean[$scope]=['palette'=>[],'typography'=>[]];
        foreach($colors as $key){$v=$entry['palette'][$key]??'';if(!is_string($v)||($v!==''&&!preg_match('/^#[0-9a-fA-F]{6}$/D',$v)))throw new InvalidArgumentException('Invalid color');$clean[$scope]['palette'][$key]=strtoupper($v);}
        foreach(['heading_font','body_font'] as $key){$v=$entry['typography'][$key]??'inherit';if(!is_string($v)||!in_array($v,$fonts,true))throw new InvalidArgumentException('Invalid font');$clean[$scope]['typography'][$key]=$v;}
    }
    // Preserve existing designs and validate only known homepage framing values.
    $framing=$value['home']['hero_framing']??[];
    $defaults=['desktop_x'=>50,'desktop_y'=>20,'mobile_x'=>50,'mobile_y'=>20,'fit'=>'cover'];
    if(!is_array($framing)||array_diff(array_keys($framing),array_keys($defaults)))throw new InvalidArgumentException('Invalid hero framing fields');
    $out=$defaults;
    foreach($framing as $key=>$v){
        if($key==='fit') { if(!is_string($v)||!in_array($v,['cover','contain'],true))throw new InvalidArgumentException('Invalid image fit'); }
        elseif(!is_int($v)||$v<0||$v>100)throw new InvalidArgumentException('Hero framing must be an integer from 0 to 100');
        $out[$key]=$v;
    }
    if(!array_key_exists('mobile_x',$framing))$out['mobile_x']=$out['desktop_x'];
    if(!array_key_exists('mobile_y',$framing))$out['mobile_y']=$out['desktop_y'];
    $clean['home']['hero_framing']=$out;
    // Scheme metadata stays with design.json, and is never interpreted as site markup.
    $library=array_key_exists('saved_schemes',$value)?$value['saved_schemes']:[];
    if(!is_array($library)||array_values($library)!==$library||count($library)>24)throw new InvalidArgumentException('Invalid saved color scheme library');
    $names=[];$clean['saved_schemes']=[];
    foreach($library as $scheme){
        if(!is_array($scheme)||array_diff(array_keys($scheme),['name','palette'])||!is_string($scheme['name']??null)||!preg_match("/^[A-Za-z0-9][A-Za-z0-9 .&'_-]{0,47}$/D",$scheme['name'])||trim($scheme['name'])!==$scheme['name']||isset($names[strtolower($scheme['name'])])||!is_array($scheme['palette']??null)||array_diff(array_keys($scheme['palette']),$colors)||array_diff($colors,array_keys($scheme['palette'])))throw new InvalidArgumentException('Invalid saved color scheme');
        $names[strtolower($scheme['name'])]=true;
        $palette=[];foreach($colors as $key){$v=$scheme['palette'][$key];if(!is_string($v)||!preg_match('/^#[0-9a-fA-F]{6}$/D',$v))throw new InvalidArgumentException('Invalid saved scheme color');$palette[$key]=strtoupper($v);}
        $clean['saved_schemes'][]=['name'=>$scheme['name'],'palette'=>$palette];
    }
    return $clean;
}
function apiRequest(array $cfg, string $method, ?array $payload=null, ?string $idempotency=null, string $entry='design'): array {
    if(!in_array($entry,['design','skills','contact'],true))throw new InvalidArgumentException('Unsupported entry');
    $url=CMS_BASE.'/repositories/'.rawurlencode($cfg['repository_id']).'/branches/'.rawurlencode(PREVIEW_BRANCH).'/files/'.rawurlencode($entry);
    $headers=['Accept: application/json','Authorization: Bearer '.$cfg['pagescms_token']];
    if($payload!==null){$headers[]='Content-Type: application/json';$headers[]='Idempotency-Key: '.$idempotency;}
    [$status,$raw]=httpsRequest($url,$method,$headers,$payload===null?null:json_encode($payload,JSON_THROW_ON_ERROR));
    if($status===409)fail(409,'The design was changed elsewhere or another save is in progress. Reload the latest saved design before trying again.');
    if($status===429)fail(429,'The Pages CMS API rate or monthly usage limit has been reached. Use the Pages CMS fallback.');
    if($status===401||$status===403)fail(503,'Pages CMS API authorization failed. Check the server token, scopes and repository API settings.');
    if($status===404)fail(503,'Pages CMS could not find the design entry. Check the repository ID, dev branch and .pages.yml.');
    if($status<200||$status>=300)fail(502,'Pages CMS did not confirm the operation (HTTP '.$status.'). Check the repository before retrying.');
    $data=json_decode($raw,true,32,JSON_THROW_ON_ERROR); if(!is_array($data))throw new RuntimeException('Unexpected Pages CMS response'); return $data;
}
function main(): void {
    if(strtolower($_SERVER['HTTP_HOST']??'')!==PREVIEW_HOST)fail(404,'Not found');
    $method=$_SERVER['REQUEST_METHOD']??'';
    if(!in_array($method,['GET','POST'],true)){header('Allow: GET, POST');fail(405,'Method not allowed');}
    if($method==='POST'&& (($_SERVER['HTTP_ORIGIN']??'')!=='https://'.PREVIEW_HOST || ($_SERVER['HTTP_X_DESIGN_EDITOR']??'')!=='1' || !preg_match('~^application/json(?:\s*;|$)~i',$_SERVER['CONTENT_TYPE']??'')))fail(403,'Same-origin editor requests only.');
    $path=dirname(__DIR__,2).'/'.CONFIG_NAME;
    if(!is_file($path)||!is_readable($path))fail(503,'Direct saving is not configured yet.');
    try{$cfg=json_decode((string)file_get_contents($path),true,16,JSON_THROW_ON_ERROR);}catch(Throwable $e){fail(503,'The private design editor configuration is invalid.');}
    if(!is_array($cfg)||!validateConfig($cfg))fail(503,'The private design editor configuration is incomplete.');
    $email=auth($cfg); // Fail closed before reading or writing any repository content.
    try {
        if($method==='GET'){
            $result=apiRequest($cfg,'GET');
            if(!is_string($result['source']??null)||!is_string($result['revision']??null)||$result['revision']==='')throw new RuntimeException('Missing source or revision');
            $design=json_decode($result['source'],true,32,JSON_THROW_ON_ERROR);
            respond(200,['design'=>$design,'revision'=>$result['revision'],'branch'=>PREVIEW_BRANCH]);
        }
        $raw=file_get_contents('php://input',false,null,0,32769);
        if($raw===false||strlen($raw)>32768)fail(413,'Design request too large.');
        try{$request=json_decode($raw,true,32,JSON_THROW_ON_ERROR);}catch(Throwable $e){fail(400,'Invalid JSON request.');}
        if(!is_array($request)||array_diff(array_keys($request),['design','revision','idempotency'])||!is_string($request['revision']??null)||!preg_match('/^[a-zA-Z0-9._:-]{1,200}$/D',$request['revision'])||!is_string($request['idempotency']??null)||!preg_match('/^[a-zA-Z0-9._:-]{8,200}$/D',$request['idempotency']))fail(400,'Missing or invalid file revision. Reload saved design.');
        try{$clean=normalizedDesign($request['design']??null);}catch(InvalidArgumentException $e){fail(400,$e->getMessage());}
        $source=json_encode($clean,JSON_PRETTY_PRINT|JSON_UNESCAPED_SLASHES|JSON_THROW_ON_ERROR)."\n";
        $result=apiRequest($cfg,'PUT',['revision'=>$request['revision'],'source'=>$source,'message'=>'Update website design via visual editor'],$request['idempotency']);
        if(!is_string($result['revision']??null)||$result['revision']==='')throw new RuntimeException('No saved revision returned');
        respond(200,['revision'=>$result['revision'],'branch'=>PREVIEW_BRANCH]);
    } catch(Throwable $e){fail(502,'The design service could not confirm the operation. Check Pages CMS before retrying.');}
}
if(PHP_SAPI!=='cli' && !defined('SHANNON_EDITOR_LIBRARY'))main();
