<?php
/** Preview-only, authenticated icon edits. Only the icon and icon_tone fields may change. */
declare(strict_types=1);
define('SHANNON_EDITOR_LIBRARY', true);
require __DIR__.'/design-editor.php';
function iconTargets(stdClass $content,string $entry): array {
    $groups=$entry==='skills'?['skills'=>'title','education'=>'school']:['links'=>'label'];
    $out=[];
    foreach($groups as $group=>$label){
        if(!is_array($content->{$group}??null))continue;
        foreach($content->{$group} as $index=>$item){
            if(!is_int($index)||!($item instanceof stdClass))continue;
            $out[]=['group'=>$group,'index'=>$index,'label'=>is_string($item->{$label}??null)?$item->{$label}:'Untitled','icon'=>is_string($item->icon??null)?$item->icon:'','tone'=>in_array($item->icon_tone??'', ['auto','light','dark'],true)?$item->icon_tone:'auto'];
        }
    }
    return $out;
}
function validateIconChanges(stdClass $content,string $entry,array $changes): stdClass {
    $groups=$entry==='skills'?['skills','education']:['links']; $seen=[];
    if(!$changes||count($changes)>100||array_values($changes)!==$changes)throw new InvalidArgumentException('Choose up to 100 icons per save.');
    foreach($changes as $change){
        if(!is_array($change)||array_diff(array_keys($change),['group','index','icon','tone'])||!in_array($change['group']??null,$groups,true)||!is_int($change['index']??null)||$change['index']<0||!(($content->{$change['group']}[$change['index']]??null) instanceof stdClass)||!is_string($change['icon']??null)||strlen($change['icon'])>80||($change['icon']!==''&&!preg_match('/^[a-z0-9]+(?:-[a-z0-9]+)*$/D',$change['icon']))||!in_array($change['tone']??null,['auto','light','dark'],true))throw new InvalidArgumentException('Invalid icon choice.');
        $key=$change['group'].':'.$change['index'];if(isset($seen[$key]))throw new InvalidArgumentException('Duplicate icon target.');$seen[$key]=true;
        $content->{$change['group']}[$change['index']]->icon=$change['icon'];
        $content->{$change['group']}[$change['index']]->icon_tone=$change['tone'];
    }
    return $content;
}
function iconEditorMain(): void {
    if(strtolower($_SERVER['HTTP_HOST']??'')!==PREVIEW_HOST)fail(404,'Not found');
    $method=$_SERVER['REQUEST_METHOD']??'';
    if(!in_array($method,['GET','POST'],true)){header('Allow: GET, POST');fail(405,'Method not allowed');}
    if($method==='POST'&&(($_SERVER['HTTP_ORIGIN']??'')!=='https://'.PREVIEW_HOST||($_SERVER['HTTP_X_DESIGN_EDITOR']??'')!=='1'||!preg_match('~^application/json(?:\s*;|$)~i',$_SERVER['CONTENT_TYPE']??'')))fail(403,'Same-origin editor requests only.');
    $entry=$_GET['entry']??'';if(!in_array($entry,['skills','contact'],true))fail(400,'Invalid content entry.');
    $path=dirname(__DIR__,2).'/'.CONFIG_NAME;
    if(!is_file($path)||!is_readable($path))fail(503,'Direct saving is not configured.');
    try{$cfg=json_decode((string)file_get_contents($path),true,16,JSON_THROW_ON_ERROR);}catch(Throwable $e){fail(503,'Invalid private editor configuration.');}
    if(!is_array($cfg)||!validateConfig($cfg))fail(503,'Incomplete private editor configuration.');
    auth($cfg);
    try {
        $result=apiRequest($cfg,'GET',null,null,$entry);
        if(!is_string($result['source']??null)||!is_string($result['revision']??null)||$result['revision']==='')throw new RuntimeException('Missing source or revision');
        $content=json_decode($result['source'],false,64,JSON_THROW_ON_ERROR);
        if(!($content instanceof stdClass))throw new RuntimeException('Invalid content');
        if($method==='GET')respond(200,['targets'=>iconTargets($content,$entry),'revision'=>$result['revision'],'branch'=>PREVIEW_BRANCH]);
        $raw=file_get_contents('php://input',false,null,0,32769);if($raw===false||strlen($raw)>32768)fail(413,'Request too large.');
        try{$request=json_decode($raw,true,32,JSON_THROW_ON_ERROR);}catch(Throwable $e){fail(400,'Invalid JSON.');}
        if(!is_array($request)||array_diff(array_keys($request),['changes','revision','idempotency'])||!is_string($request['revision']??null)||!is_string($request['idempotency']??null)||!preg_match('/^[a-zA-Z0-9._:-]{8,200}$/D',$request['idempotency'])||!is_array($request['changes']??null))fail(400,'Invalid icon update.');
        if(!hash_equals($result['revision'],$request['revision']))fail(409,'Content changed elsewhere. Reload the latest entries before editing icons again.');
        try{$clean=validateIconChanges($content,$entry,$request['changes']);}catch(InvalidArgumentException $e){fail(400,$e->getMessage());}
        $source=json_encode($clean,JSON_PRETTY_PRINT|JSON_UNESCAPED_SLASHES|JSON_UNESCAPED_UNICODE|JSON_THROW_ON_ERROR)."\n";
        $saved=apiRequest($cfg,'PUT',['revision'=>$result['revision'],'source'=>$source,'message'=>'Update Bootstrap icons via icon picker'],$request['idempotency'],$entry);
        if(!is_string($saved['revision']??null)||$saved['revision']==='')throw new RuntimeException('Missing saved revision');
        respond(200,['targets'=>iconTargets($clean,$entry),'revision'=>$saved['revision'],'branch'=>PREVIEW_BRANCH]);
    }catch(Throwable $e){fail(502,'Icon service could not confirm the operation. Check Pages CMS before retrying.');}
}
if(PHP_SAPI!=='cli')iconEditorMain();
