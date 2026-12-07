<?php
/** Render metadata at request time while preserving existing HTML URLs and CMS frontend. */
declare(strict_types=1);
function seoRead(string $name): array {
    $raw=@file_get_contents(__DIR__.'/content/'.$name.'.json');
    if($raw===false)return [];
    try{$data=json_decode($raw,true,64,JSON_THROW_ON_ERROR);return is_array($data)?$data:[];}catch(Throwable $e){return [];}
}
function seoEscape(string $s): string {return htmlspecialchars($s,ENT_QUOTES|ENT_SUBSTITUTE,'UTF-8');}
function seoImage($value): ?string {
    if(!is_string($value)||!str_starts_with($value,'/assets/images/')||strpbrk($value,'?#')!==false)return null;
    $path=rawurldecode($value);if(!str_starts_with($path,'/assets/images/')||preg_match('/[\x00-\x1f\\\\]/',$path)||!preg_match('/\.(?:jpe?g|png|webp|gif|avif)$/iD',$path))return null;
    $parts=explode('/',substr($path,1));foreach($parts as $part)if($part===''||$part==='.'||$part==='..')return null;
    $real=realpath(__DIR__.$path);$base=realpath(__DIR__.'/assets/images');
    if($real===false||$base===false||!is_file($real)||!str_starts_with($real,$base.DIRECTORY_SEPARATOR))return null;
    return 'https://shannonyardley.com/'.implode('/',array_map('rawurlencode',$parts));
}
function seoStringList($value,bool $urls=false): array {
    if(!is_array($value))return [];$out=[];
    foreach($value as $item){if(!is_string($item)||trim($item)==='')continue;if($urls){$p=parse_url($item);if(!is_array($p)||!in_array(strtolower($p['scheme']??''),['http','https'],true)||empty($p['host'])||isset($p['user'])||isset($p['pass'])||preg_match('/[\x00-\x20]/',$item))continue;}$out[]=$item;}
    return $out;
}
function renderSeo(string $html,string $page,array $seo,array $settings,bool $preview): string {
    $meta=is_array($seo[$page]??null)?$seo[$page]:[];
    $title=is_string($meta['title']??null)&&trim($meta['title'])!==''?$meta['title']:null;
    $description=is_string($meta['description']??null)?$meta['description']:null;
    $image=seoImage($meta['social_image']??null);
    $canonical='https://shannonyardley.com'.['home'=>'/','about'=>'/about.html','portfolio'=>'/portfolio/','skills'=>'/skills.html','contact'=>'/contact.html'][$page];
    $html=preg_replace_callback('~<head\b[^>]*>.*?</head>~is',function($m)use($page,$seo,$settings,$title,$description,$image,$canonical,$preview){
        $head=$m[0];
        if($title!==null)$head=preg_replace_callback('~<title\b[^>]*>.*?</title>~is',fn()=>'<title>'.seoEscape($title).'</title>',$head,1);
        $values=['description'=>$description,'og:title'=>$title,'og:description'=>$description,'og:image'=>$image,'og:url'=>$canonical,'twitter:title'=>$title,'twitter:description'=>$description,'twitter:image'=>$image];
        $head=preg_replace_callback('~<meta\s+(name|property)="([^"]+)"\s+content="[^"]*"\s*/?>~i',function($tag)use($values,$image){$key=strtolower($tag[2]);if($image!==null&&in_array($key,['og:image:width','og:image:height'],true))return '';if(!array_key_exists($key,$values)||$values[$key]===null)return $tag[0];return '<meta '.$tag[1].'="'.$tag[2].'" content="'.seoEscape($values[$key]).'" />';},$head);
        $head=preg_replace_callback('~<link\s+rel="canonical"\s+href="[^"]*"\s*/?>~i',fn()=>'<link rel="canonical" href="'.seoEscape($canonical).'" />',$head,1);
        if($page==='home')$head=preg_replace_callback('~(<script\s+type="application/ld\+json"\s*>)(.*?)(</script>)~is',function($tag)use($seo,$settings){
            try{$schema=json_decode($tag[2],true,32,JSON_THROW_ON_ERROR);if(!is_array($schema))return $tag[0];$person=is_array($seo['person']??null)?$seo['person']:[];
                foreach(['name'=>'name','professional_title'=>'jobTitle'] as $key=>$target)if(is_string($settings[$key]??null)&&trim($settings[$key])!=='')$schema[$target]=$settings[$key];
                if(is_string($person['description']??null))$schema['description']=$person['description'];
                if(is_string($person['university']??null)){if(trim($person['university'])!=='')$schema['alumniOf']=['@type'=>'CollegeOrUniversity','name'=>$person['university']];else unset($schema['alumniOf']);}
                if(is_array($person['topics']??null))$schema['knowsAbout']=seoStringList($person['topics']);
                if(is_array($person['profile_urls']??null))$schema['sameAs']=seoStringList($person['profile_urls'],true);
                return $tag[1]."\n".json_encode($schema,JSON_HEX_TAG|JSON_HEX_AMP|JSON_HEX_APOS|JSON_HEX_QUOT|JSON_UNESCAPED_SLASHES|JSON_UNESCAPED_UNICODE|JSON_THROW_ON_ERROR)."\n".$tag[3];
            }catch(Throwable $e){return $tag[0];}
        },$head,1);
        if($preview)$head=str_replace('</head>',"  <meta name=\"robots\" content=\"noindex, nofollow\" />\n</head>",$head);
        return $head;
    },$html,1)??$html;
    return preg_replace('/<html\b/i','<html data-seo-rendered="true"',$html,1)??$html;
}
/** Version local JS/CSS by file contents; preserve the original HTML and external URLs. */
function versionSiteAssets(string $html,string $template): string {
    $root=realpath(__DIR__);
    if($root===false)return $html;
    $hashes=[];
    return preg_replace_callback('~<(script|link)\b[^>]*>~i',function($tag)use($root,$template,&$hashes){
        $attribute=strtolower($tag[1])==='script'?'src':'href';
        return preg_replace_callback('~(\s'. $attribute .'\s*=\s*)(["\'])(.*?)\2~is',function($attr)use($root,$template,&$hashes,$attribute){
            $url=html_entity_decode($attr[3],ENT_QUOTES|ENT_HTML5,'UTF-8');
            // Only version same-origin relative/root-relative assets. No network requests.
            if($url===''||str_starts_with($url,'//')||preg_match('~^[a-z][a-z0-9+.-]*:|[\x00-\x20\\\\]~i',$url))return $attr[0];
            $parts=parse_url($url);
            if($parts===false||isset($parts['scheme'])||isset($parts['host'])||empty($parts['path']))return $attr[0];
            $path=$parts['path'];
            if(!preg_match('~^[a-zA-Z0-9_./-]+$~D',$path))return $attr[0];
            $relative=str_starts_with($path,'/')?ltrim($path,'/'):(dirname($template)==='.'?'':dirname($template).'/').$path;
            $normalized=[];
            foreach(explode('/',$relative) as $part){
                if($part===''||$part==='.')continue;
                if($part==='..'){if(!$normalized)return $attr[0];array_pop($normalized);continue;}
                $normalized[]=$part;
            }
            $relative=implode('/',$normalized);
            $pattern=$attribute==='src'?'~^js/(?:[A-Za-z0-9_-][A-Za-z0-9_.-]*/)*[A-Za-z0-9_-][A-Za-z0-9_.-]*\.js$~iD':'~^css/(?:[A-Za-z0-9_-][A-Za-z0-9_.-]*/)*[A-Za-z0-9_-][A-Za-z0-9_.-]*\.css$~iD';
            if(!preg_match($pattern,$relative))return $attr[0];
            $file=realpath($root.'/'.$relative);
            $directory=$root.DIRECTORY_SEPARATOR.($attribute==='src'?'js':'css').DIRECTORY_SEPARATOR;
            if($file===false||!str_starts_with($file,$directory)||!is_file($file)||!is_readable($file))return $attr[0];
            if(!isset($hashes[$file]))$hashes[$file]=hash_file('sha256',$file);
            if($hashes[$file]===false)return $attr[0];
            // Replace any previous v parameter; preserve other parameters and fragments.
            $query=[];
            foreach(explode('&',$parts['query']??'') as $param){
                if($param===''||rawurldecode(explode('=',$param,2)[0])==='v')continue;
                $query[]=$param;
            }
            $query[]='v='.substr($hashes[$file],0,16);
            $versioned=$path.'?'.implode('&',$query).(isset($parts['fragment'])?'#'.$parts['fragment']:'');
            return $attr[1].$attr[2].seoEscape($versioned).$attr[2];
        },$tag[0],1)??$tag[0];
    },$html)??$html;
}
function renderMain(): void {
    $path=parse_url($_SERVER['REQUEST_URI']??'/',PHP_URL_PATH);
    $routes=['/'=>['home','index.html'],'/index.html'=>['home','index.html'],'/about.html'=>['about','about.html'],'/skills.html'=>['skills','skills.html'],'/contact.html'=>['contact','contact.html'],'/portfolio/'=>['portfolio','portfolio/index.html'],'/portfolio/index.html'=>['portfolio','portfolio/index.html']];
    if(!is_string($path)||!isset($routes[$path])){http_response_code(404);exit;}
    [$page,$file]=$routes[$path];$html=@file_get_contents(__DIR__.'/'.$file);if($html===false){http_response_code(503);exit;}
    $preview=strtolower($_SERVER['HTTP_HOST']??'')==='preview.shannonyardley.com';
    header('Content-Type: text/html; charset=utf-8');
    if($preview){header('X-Robots-Tag: noindex, nofollow');header('Cache-Control: private, no-store, max-age=0');}
    else header('Cache-Control: no-cache, max-age=0, must-revalidate');
    echo versionSiteAssets(renderSeo($html,$page,seoRead('seo'),seoRead('site-settings'),$preview),$file);
}
if(!defined('SHANNON_SEO_LIBRARY'))renderMain();
