param([switch]$Stop)
$ErrorActionPreference='Stop'
$env:TUNTUN_COMPAT='0'
$env:TUNTUN_FIXTURES='0'
$env:TUNTUN_HOST='127.0.0.1'
if(!$env:TUNTUN_PORT){$env:TUNTUN_PORT='8611'}
$port=[int]$env:TUNTUN_PORT
$url="http://127.0.0.1:$port"
if(!$env:TUNTUN_DATA){$env:TUNTUN_DATA=Join-Path $env:LOCALAPPDATA 'Tuntun11'}
$pidFile=Join-Path $env:TUNTUN_DATA "local-$port.pid"
function Test-MealInstance {
 try {
  if(!(Test-Path -LiteralPath $pidFile)){return $false}
  $expected=[int](Get-Content -LiteralPath $pidFile)
  $owner=Get-NetTCPConnection -State Listen -LocalPort $port -LocalAddress 127.0.0.1 -ErrorAction Stop
  if($owner.OwningProcess -ne $expected -or (Get-Process -Id $expected).Name -ne 'node'){return $false}
  $mode=Invoke-RestMethod -Uri "$url/mode" -TimeoutSec 2
  return (!$mode.shared -and !$mode.fixtures -and $mode.version -eq 'R3')
 }catch{return $false}
}
if($Stop){
 if(Test-MealInstance){
   Stop-Process -Id ([int](Get-Content -LiteralPath $pidFile)) -ErrorAction Stop
   Remove-Item -LiteralPath $pidFile
 }
 return
}
if(!(Test-MealInstance)){
 $exe=(Get-Command node.exe -ErrorAction Stop).Source
 if([int](& $exe -p 'process.versions.node.split(String.fromCharCode(46))[0]') -lt 24){throw 'Please install Node.js 24 or later.'}
 if(Get-NetTCPConnection -State Listen -LocalPort $port -ErrorAction SilentlyContinue){throw "Port $port is busy. Choose a free TUNTUN_PORT."}
 $proc=Start-Process -FilePath $exe -ArgumentList 'server.cjs' -WorkingDirectory $PSScriptRoot -PassThru -WindowStyle Hidden
 for($i=0;$i -lt 40;$i++){
   Start-Sleep -Milliseconds 200
   if($proc.HasExited){throw 'Service failed. Run node server.cjs in this folder to diagnose.'}
   try{if((Invoke-RestMethod -Uri "$url/health" -TimeoutSec 1) -eq 'tuntun11-ready'){break}}catch{}
 }
 $proc.Id | Set-Content -LiteralPath $pidFile -Encoding ascii
 if(!(Test-MealInstance)){throw "Cannot verify local service at $url."}
}
Write-Host $url
if(!$env:TUNTUN_HEADLESS){Start-Process -FilePath $url}
