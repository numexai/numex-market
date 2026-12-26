'use strict';
/* RafEtiketi-Kur.cmd üreticisi: uygulama dosyalarını tek bir çift-tıklanır kurulum dosyasına gömer.
   Kurulum dosyası Windows'un kendi PowerShell'i ile çalışır; kurulum için internet ya da ek program gerekmez.
   Kullanım: node arac/kurulum-uret.js */
const fs = require('fs');
const path = require('path');

const KOK = path.join(__dirname, '..');
const CIKTI = path.join(KOK, 'RafEtiketi-Kur.cmd');

const DOSYALAR = [
  'index.html',
  'app/style.css',
  'app/core.js',
  'app/app.js',
  'baslat.bat'
];

function icerikOku(goreli) {
  const ham = fs.readFileSync(path.join(KOK, goreli), 'utf8').replace(/^\uFEFF/, '');
  const satirlar = ham.replace(/\r\n/g, '\n').replace(/\r/g, '\n').split('\n');
  // PowerShell here-string kapanışı satır başında '@ olmamalı
  for (const s of satirlar) {
    if (s.startsWith("'@")) {
      throw new Error(goreli + ' içinde satır başında \'@ var; here-string içine gömülemez.');
    }
  }
  return satirlar;
}

const ps = [];
ps.push("# Raf Etiketi kurulum betigi. Otomatik uretilmistir: arac/kurulum-uret.js");
ps.push("$ErrorActionPreference = 'Stop'");
ps.push("$hedef = $env:RAF_KUR_HEDEF");
ps.push("$testKipi = $false");
ps.push("if ($hedef) { $testKipi = $true } else { $hedef = Join-Path $env:LOCALAPPDATA 'RafEtiketi' }");
ps.push("Write-Host ''");
ps.push("Write-Host '  Raf Etiketi kuruluyor...'");
ps.push("if (-not (Test-Path -LiteralPath $hedef)) { New-Item -ItemType Directory -Path $hedef -Force | Out-Null }");
ps.push("$utf8 = New-Object System.Text.UTF8Encoding -ArgumentList $false");
ps.push("function Yaz([string]$goreli, [string]$icerik) {");
ps.push("  $yol = Join-Path $hedef $goreli");
ps.push("  $ust = Split-Path -Parent $yol");
ps.push("  if (-not (Test-Path -LiteralPath $ust)) { New-Item -ItemType Directory -Path $ust -Force | Out-Null }");
ps.push("  [IO.File]::WriteAllText($yol, $icerik, $utf8)");
ps.push("}");
ps.push("");

for (const goreli of DOSYALAR) {
  const satirlar = icerikOku(goreli);
  ps.push("Yaz '" + goreli + "' @'");
  for (const s of satirlar) ps.push(s);
  ps.push("'@");
  ps.push("");
}

ps.push("if ($testKipi) { Write-Host ('  Test kipi: dosyalar yazildi: ' + $hedef); exit 0 }");
ps.push("# Tarayici: once Edge, sonra Chrome (ikisi de Windows'ta hazir gelir ya da yaygin kuruludur)");
ps.push("$tarayici = ''");
ps.push("$adaylar = @()");
ps.push("$pf86 = ${env:ProgramFiles(x86)}");
ps.push("if ($pf86) { $adaylar += (Join-Path $pf86 'Microsoft\\Edge\\Application\\msedge.exe') }");
ps.push("if ($env:ProgramFiles) { $adaylar += (Join-Path $env:ProgramFiles 'Microsoft\\Edge\\Application\\msedge.exe') }");
ps.push("if ($env:LOCALAPPDATA) { $adaylar += (Join-Path $env:LOCALAPPDATA 'Google\\Chrome\\Application\\chrome.exe') }");
ps.push("if ($env:ProgramFiles) { $adaylar += (Join-Path $env:ProgramFiles 'Google\\Chrome\\Application\\chrome.exe') }");
ps.push("foreach ($a in $adaylar) { if (Test-Path -LiteralPath $a) { $tarayici = $a; break } }");
ps.push("$html = Join-Path $hedef 'index.html'");
ps.push("$url = 'file:///' + ($html -replace '\\\\', '/')");
ps.push("$masaustu = [Environment]::GetFolderPath('Desktop')");
ps.push("$lnk = Join-Path $masaustu 'Raf Etiketi.lnk'");
ps.push("$ws = New-Object -ComObject WScript.Shell");
ps.push("$k = $ws.CreateShortcut($lnk)");
ps.push("if ($tarayici) {");
ps.push("  $k.TargetPath = $tarayici");
ps.push("  $k.Arguments = '--app=\"' + $url + '\" --window-size=1280,900'");
ps.push("  $k.IconLocation = $tarayici + ',0'");
ps.push("} else {");
ps.push("  $k.TargetPath = $html");
ps.push("}");
ps.push("$k.WorkingDirectory = $hedef");
ps.push("$k.Description = 'Raf Etiketi - mahalle marketi raf etiketi programi'");
ps.push("$k.Save()");
ps.push("Write-Host ''");
ps.push("Write-Host '  Kurulum tamamlandi.'");
ps.push("Write-Host '  Masaustune \"Raf Etiketi\" kisayolu eklendi. Program simdi aciliyor...'");
ps.push("Invoke-Item -LiteralPath $lnk");
ps.push("Start-Sleep -Seconds 2");

const baslik = [
  "@echo off",
  "chcp 65001 >nul & powershell -NoProfile -ExecutionPolicy Bypass -Command \"$k = [IO.File]::ReadAllText('%~f0', [Text.Encoding]::UTF8) -split '\\r?\\n', 5; try { & ([ScriptBlock]::Create($k[4])) } catch { Write-Host ''; Write-Host ('  KURULUM HATASI: ' + $_.Exception.Message) -ForegroundColor Red; exit 1 }\"",
  "if errorlevel 1 pause",
  "exit /b"
];

const metin = baslik.concat(ps).join('\r\n') + '\r\n';
fs.writeFileSync(CIKTI, metin, 'utf8');
console.log('Yazildi: ' + CIKTI + ' (' + Buffer.byteLength(metin, 'utf8') + ' bayt, ' + DOSYALAR.length + ' dosya gomulu)');
