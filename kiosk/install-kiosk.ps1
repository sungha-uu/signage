# 섹시한 꾼만두 TV 메뉴판 - 브라우저 키오스크 설치 스크립트
#
# 하는 일
#   1. Windows 시작프로그램 폴더에 "Edge 앱 전체 화면으로 메뉴판 열기" 바로가기를 만든다.
#      (Edge 키오스크 모드는 InPrivate라 끌 때마다 저장본이 지워져서, 부팅 때마다 사진·영상을 새로 받느라 느리고
#       인터넷이 끊기면 뜨지 않는다. 앱 모드 + 전용 프로필은 저장본이 남아 부팅 직후에도 바로 뜬다.)
#      같은 바로가기를 바탕화면에도 만든다(메뉴판을 껐을 때 다시 켜는 용도).
#   2. (선택) 화면 끄기·절전을 "안 함"으로 바꾼다.
#   3. (선택) 예전 EXE 메뉴판과 자동 업데이터를 끈다. EXE는 지우지 않고 백업 폴더로 옮긴다.
#   4. (선택) 지금 바로 메뉴판을 연다.
#
# 실행: 같은 폴더의 "설치.cmd"를 더블클릭한다.
# 제거: powershell -ExecutionPolicy Bypass -File install-kiosk.ps1 -Uninstall

param(
  [string]$Url = "https://sungha-uu.github.io/signage/live/?mode=signage",
  [switch]$Uninstall
)

$ErrorActionPreference = "Stop"

$shortcutName = "섹시한 꾼만두 메뉴판 (키오스크).lnk"
$startupDir = [Environment]::GetFolderPath("Startup")
$shortcutPath = Join-Path $startupDir $shortcutName
$desktopShortcutPath = Join-Path ([Environment]::GetFolderPath("Desktop")) $shortcutName
$profileDir = Join-Path $env:LOCALAPPDATA "Sexy-Kkunmandu\EdgeKiosk"
$backupDir = Join-Path $env:LOCALAPPDATA "Sexy-Kkunmandu\old-exe-backup"
$updaterTaskName = "Sexy Kkunmandu Signage Updater"

function Ask-YesNo([string]$question) {
  $answer = Read-Host "$question (Y/N)"
  return $answer -match "^(y|yes|ㅛ|예|네)$"
}

if ($Uninstall) {
  $removed = $false
  foreach ($path in @($shortcutPath, $desktopShortcutPath)) {
    if (Test-Path $path) {
      Remove-Item $path -Force
      Write-Host "바로가기를 지웠습니다: $path"
      $removed = $true
    }
  }
  if (-not $removed) { Write-Host "지울 바로가기가 없습니다." }
  exit 0
}

# 1. Edge 찾기
$edgeCandidates = @(
  "${env:ProgramFiles(x86)}\Microsoft\Edge\Application\msedge.exe",
  "$env:ProgramFiles\Microsoft\Edge\Application\msedge.exe"
)
$edge = $edgeCandidates | Where-Object { Test-Path $_ } | Select-Object -First 1
if (-not $edge) {
  Write-Host "Microsoft Edge를 찾지 못했습니다. Edge를 설치한 뒤 다시 실행해 주세요." -ForegroundColor Red
  exit 1
}

# 2. 시작프로그램 바로가기 만들기
New-Item -ItemType Directory -Force -Path $profileDir | Out-Null
$arguments = @(
  "--app=`"$Url`"",
  "--start-fullscreen",
  "--no-first-run",
  "--hide-crash-restore-bubble",
  "--autoplay-policy=no-user-gesture-required",
  "--user-data-dir=`"$profileDir`""
) -join " "

$shell = New-Object -ComObject WScript.Shell
# 시작프로그램(부팅 때 자동 실행)과 바탕화면(껐을 때 다시 켜기) 두 곳에 같은 바로가기를 만든다. 있으면 새 설정으로 덮어쓴다.
foreach ($path in @($shortcutPath, $desktopShortcutPath)) {
  $shortcut = $shell.CreateShortcut($path)
  $shortcut.TargetPath = $edge
  $shortcut.Arguments = $arguments
  $shortcut.WorkingDirectory = Split-Path $edge
  $shortcut.IconLocation = "$edge,0"
  $shortcut.Description = "섹시한 꾼만두 TV 메뉴판 (Edge 앱 전체 화면)"
  $shortcut.Save()
  Write-Host "바로가기를 만들었습니다: $path" -ForegroundColor Green
}

# 3. 화면 꺼짐·절전 끄기 (전원 연결 상태 기준)
if (Ask-YesNo "TV 화면이 꺼지지 않도록 '화면 끄기'와 '절전'을 '안 함'으로 바꿀까요?") {
  powercfg /change monitor-timeout-ac 0
  powercfg /change standby-timeout-ac 0
  Write-Host "화면 끄기·절전을 '안 함'으로 바꿨습니다." -ForegroundColor Green
}

# 4. 예전 EXE 메뉴판·업데이터 끄기
$oldExes = Get-ChildItem -Path $startupDir -Filter *.exe -ErrorAction SilentlyContinue |
  Where-Object { $_.Name -like "*Kkunmandu*" -or $_.Name -like "*꾼만두*" }
$updaterTask = Get-ScheduledTask -TaskName $updaterTaskName -ErrorAction SilentlyContinue

if ($oldExes -or $updaterTask) {
  Write-Host ""
  Write-Host "예전 EXE 방식이 설치되어 있습니다. 그대로 두면 메뉴판이 두 개 뜹니다."
  $oldExes | ForEach-Object { Write-Host "  - 시작프로그램 EXE: $($_.FullName)" }
  if ($updaterTask) { Write-Host "  - 자동 업데이터 작업: $updaterTaskName" }
  if (Ask-YesNo "예전 EXE와 업데이터를 끌까요? (EXE는 백업 폴더로 옮기고 지우지 않습니다)") {
    if ($updaterTask) {
      Disable-ScheduledTask -TaskName $updaterTaskName | Out-Null
      Write-Host "자동 업데이터 작업을 사용 안 함으로 바꿨습니다."
    }
    Get-Process -Name "SignageUpdater" -ErrorAction SilentlyContinue | Stop-Process -Force
    foreach ($exe in $oldExes) {
      Get-Process -ErrorAction SilentlyContinue | Where-Object { $_.Path -eq $exe.FullName } | Stop-Process -Force
      New-Item -ItemType Directory -Force -Path $backupDir | Out-Null
      Move-Item -Path $exe.FullName -Destination $backupDir -Force
      Write-Host "옮김: $($exe.Name) -> $backupDir"
    }
  }
}

# 5. 바로 실행
Write-Host ""
Write-Host "메뉴판을 닫으려면 Alt + F4를 누르세요."
if (Ask-YesNo "지금 메뉴판을 열까요?") {
  Start-Process -FilePath $shortcutPath
}
