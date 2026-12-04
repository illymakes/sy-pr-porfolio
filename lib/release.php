<?php
/** Shared deterministic fingerprint. Keep path rules aligned with tools/publish-preview.py. */
declare(strict_types=1);
const RELEASE_CONTENT = ['about','contact','design','home','portfolio','portfolio-order','seo','site-settings','skills'];
const RELEASE_ROOT = ['.htaccess','index.html','about.html','skills.html','contact.html','portfolio/index.html','favicon.ico','robots.txt','sitemap.xml','render-page.php','release-status.php'];
const RELEASE_DIRS = ['api','css','js','lib','design-editor','publish'];
const RELEASE_MANAGED_DIRS = ['content/projects','content/categories','content/companies','assets/images','assets/downloads'];
function releaseManaged(string $p): bool {
    if (in_array($p,array_map(fn($n)=>'content/'.$n.'.json',RELEASE_CONTENT),true)) return true;
    foreach(RELEASE_MANAGED_DIRS as $dir) if(str_starts_with($p,$dir.'/')) return true;
    return false;
}
function releasePathCheck(string $path): void {
    if(!preg_match('//u',$path)||preg_match('/[\x00-\x1f\x7f\\\\]/',$path))throw new RuntimeException('Invalid release path');
    foreach(explode('/',$path) as $part) if($part===''||$part[0]==='.'||preg_match('/\.(?:php[0-9]*|phtml|phar|cgi|pl|shtml|asp|aspx|jsp|exe|sh)(?:\.|$)/i',$part)) throw new RuntimeException('Unsafe managed filename');
    if(str_starts_with($path,'content/')) {if(!preg_match('~^content/(?:projects|categories|companies)/[^/]+\.json$~D',$path)&&!in_array($path,array_map(fn($n)=>'content/'.$n.'.json',RELEASE_CONTENT),true))throw new RuntimeException('Unexpected content filename');}
    elseif(str_starts_with($path,'assets/images/')) {if(!preg_match('/\.(?:jpe?g|png|webp|gif|avif)$/iD',$path))throw new RuntimeException('Unsupported image extension');}
    elseif(str_starts_with($path,'assets/downloads/')) {if(!preg_match('/\.pdf$/iD',$path))throw new RuntimeException('Unsupported document extension');}
}
function releaseSnapshot(string $root): string {
    $paths=[];
    $file=function(string $path)use($root,&$paths){$full=$root.'/'.$path;if(is_link($full)||!is_file($full)||!is_readable($full))throw new RuntimeException('Missing or invalid release file');if(releaseManaged($path))releasePathCheck($path);$hash=hash_file('sha256',$full);if($hash===false)throw new RuntimeException('Unable to hash release file');$paths[$path]=$hash;};
    foreach(RELEASE_ROOT as $path)$file($path);
    foreach(RELEASE_CONTENT as $name)$file('content/'.$name.'.json');
    foreach(array_merge(RELEASE_DIRS,RELEASE_MANAGED_DIRS) as $dir){
        $full=$root.'/'.$dir;
        if(is_link($full))throw new RuntimeException('Unexpected symlink');
        if(!is_dir($full)){if(in_array($dir,RELEASE_MANAGED_DIRS,true))continue;throw new RuntimeException('Missing runtime directory');}
        $it=new RecursiveIteratorIterator(new RecursiveDirectoryIterator($full,FilesystemIterator::SKIP_DOTS),RecursiveIteratorIterator::SELF_FIRST);
        foreach($it as $item){if($item->isLink())throw new RuntimeException('Unexpected symlink');if($item->isDir())continue;$file(substr($item->getPathname(),strlen($root)+1));}
    }
    ksort($paths,SORT_STRING);$ctx=hash_init('sha256');
    foreach($paths as $path=>$hash)hash_update($ctx,$path."\0".$hash."\n");
    return hash_final($ctx);
}
