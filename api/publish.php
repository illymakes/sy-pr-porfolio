<?php
/** Authenticated publisher: dispatch only the fixed production workflow. */
declare(strict_types=1);
define('SHANNON_EDITOR_LIBRARY',true);
require __DIR__.'/design-editor.php';
require dirname(__DIR__).'/lib/release.php';
const PUBLISH_WORKFLOW='publish-preview.yml';
function publishConfig(): array {
    $path=dirname(__DIR__,2).'/'.CONFIG_NAME;
    if(!is_readable($path))fail(503,'Publisher configuration unavailable. Ask the website administrator.');
    try{$cfg=json_decode((string)file_get_contents($path),true,16,JSON_THROW_ON_ERROR);}catch(Throwable $e){fail(503,'Invalid publisher configuration.');}
    if(!is_array($cfg)||!validateConfig($cfg))fail(503,'Incomplete preview authentication configuration.');
    auth($cfg);
    if(!is_string($cfg['github_repository']??null)||!preg_match('~^[A-Za-z0-9-]+/[A-Za-z0-9_.-]+$~D',$cfg['github_repository'])||!is_string($cfg['github_actions_token']??null)||!preg_match('/^github_pat_[A-Za-z0-9_]{20,300}$/D',$cfg['github_actions_token']))fail(503,'Publishing is not configured yet. Ask the website administrator.');
    return $cfg;
}
function githubPublish(array $cfg,string $suffix,string $method='GET',?array $payload=null): array {
    $headers=['Accept: application/vnd.github+json','Authorization: Bearer '.$cfg['github_actions_token'],'X-GitHub-Api-Version: 2026-03-10','User-Agent: Shannon-Portfolio-Publisher'];
    if($payload!==null)$headers[]='Content-Type: application/json';
    return httpsRequest('https://api.github.com/repos/'.$cfg['github_repository'].$suffix,$method,$headers,$payload===null?null:json_encode($payload,JSON_THROW_ON_ERROR));
}
function liveSnapshot(): ?string {
    try{[$status,$body]=httpsRequest('https://shannonyardley.com/release-status.php?v='.bin2hex(random_bytes(8)),'GET',['Accept: application/json','Cache-Control: no-cache','User-Agent: Shannon-Portfolio-Publisher']);if($status!==200)return null;$data=json_decode($body,true,8,JSON_THROW_ON_ERROR);$hash=$data['snapshot']??null;return is_string($hash)&&preg_match('/^[a-f0-9]{64}$/D',$hash)?$hash:null;}catch(Throwable $e){return null;}
}
function publisherMain(): void {
    if(strtolower($_SERVER['HTTP_HOST']??'')!==PREVIEW_HOST)fail(404,'Not found');
    $method=$_SERVER['REQUEST_METHOD']??'';
    if(!in_array($method,['GET','POST'],true)){header('Allow: GET, POST');fail(405,'Method not allowed');}
    if($method==='POST'&&(($_SERVER['HTTP_ORIGIN']??'')!=='https://'.PREVIEW_HOST||($_SERVER['HTTP_X_DESIGN_EDITOR']??'')!=='1'||!preg_match('~^application/json(?:\s*;|$)~i',$_SERVER['CONTENT_TYPE']??'')))fail(403,'Same-origin publisher requests only.');
    $cfg=publishConfig();
    try{
        if($method==='GET'&&isset($_GET['run'])){
            $id=$_GET['run'];if(!is_string($id)||!preg_match('/^[1-9][0-9]{0,19}$/D',$id))fail(400,'Invalid run ID.');
            [$status,$body]=githubPublish($cfg,'/actions/runs/'.$id);
            if($status!==200)fail(502,'Could not verify publishing run.');
            $run=json_decode($body,true,32,JSON_THROW_ON_ERROR);
            if(($run['path']??null)!=='.github/workflows/'.PUBLISH_WORKFLOW||($run['head_branch']??null)!=='main')fail(404,'Publishing run not found.');
            respond(200,['status'=>$run['status']??'unknown','conclusion'=>$run['conclusion']??null,'live'=>liveSnapshot()]);
        }
        $snapshot=releaseSnapshot(dirname(__DIR__));$live=liveSnapshot();
        if($method==='GET')respond(200,['snapshot'=>$snapshot,'live'=>$live,'branch'=>PREVIEW_BRANCH]);
        $raw=file_get_contents('php://input',false,null,0,1025);if($raw===false||strlen($raw)>1024)fail(413,'Request too large.');
        try{$req=json_decode($raw,true,8,JSON_THROW_ON_ERROR);}catch(Throwable $e){fail(400,'Invalid publish request.');}
        if(!is_array($req)||array_keys($req)!==['snapshot']||!is_string($req['snapshot'])||!preg_match('/^[a-f0-9]{64}$/D',$req['snapshot']))fail(400,'Invalid snapshot.');
        if(!hash_equals($snapshot,$req['snapshot']))fail(409,'Preview changed. Refresh the website and review again.');
        if($live===null)fail(503,'Live deployment cannot be verified. Ask the administrator before publishing.');
        if(hash_equals($live,$snapshot))respond(200,['already_live'=>true]);
        [$status,$body]=githubPublish($cfg,'/actions/workflows/'.PUBLISH_WORKFLOW.'/dispatches','POST',['ref'=>'main','inputs'=>['snapshot'=>$snapshot]]);
        if($status!==200){if($status===401||$status===403||$status===404)fail(503,'Publishing workflow or token unavailable. Ask the administrator.');fail(502,'GitHub did not return a run ID. Check the workflow history before retrying (HTTP '.$status.').');}
        $run=json_decode($body,true,16,JSON_THROW_ON_ERROR);$id=$run['workflow_run_id']??null;
        if(!is_int($id)||$id<=0)fail(502,'GitHub did not return a run ID. Ask the administrator to check workflow history.');
        respond(200,['run'=>(string)$id,'snapshot'=>$snapshot]);
    }catch(Throwable $e){fail(502,'Publishing could not be verified. Check the preview and ask the administrator before retrying.');}
}
if(PHP_SAPI!=='cli')publisherMain();
