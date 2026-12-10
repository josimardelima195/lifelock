$ErrorActionPreference = "Stop"
$root = Join-Path $env:APPDATA "LIFELOCK"
New-Item -ItemType Directory -Path $root -Force | Out-Null
$backup = Join-Path $root "dns-backup.json"
$hostsPath = Join-Path $env:SystemRoot "System32\drivers\etc\hosts"
$hostsBackup = Join-Path $root "hosts-backup.txt"

if (-not (Test-Path $backup)) {
    $current = Get-DnsClientServerAddress -AddressFamily IPv4 |
        Where-Object { $_.InterfaceAlias -notmatch "Loopback" } |
        ForEach-Object {
            $ipInterface = Get-NetIPInterface -InterfaceIndex $_.InterfaceIndex -AddressFamily IPv4
            [pscustomobject]@{
                InterfaceIndex = $_.InterfaceIndex
                InterfaceAlias = $_.InterfaceAlias
                ServerAddresses = @($_.ServerAddresses)
                Dhcp = [string]$ipInterface.Dhcp
            }
        }
    $current | ConvertTo-Json -Depth 5 | Set-Content -Path $backup -Encoding UTF8
}
if (-not (Test-Path $hostsBackup) -and (Test-Path $hostsPath)) {
    Copy-Item -Path $hostsPath -Destination $hostsBackup -Force
}

$active = Get-NetAdapter | Where-Object { $_.Status -eq "Up" }
foreach ($adapter in $active) {
    Set-DnsClientServerAddress -InterfaceIndex $adapter.ifIndex -ServerAddresses @("1.1.1.3", "1.0.0.3")
}

$settingsPath = Join-Path $root "settings.json"
$domains = @()
if (Test-Path $settingsPath) {
    $settings = Get-Content -Path $settingsPath -Raw | ConvertFrom-Json
    $domains = @($settings.customDomains | Where-Object { $_ })
}
$currentHosts = Get-Content -Path $hostsPath -Raw
$currentHosts = [regex]::Replace($currentHosts, '(?ms)\r?\n?# BEGIN LIFELOCK.*?# END LIFELOCK\r?\n?', [Environment]::NewLine)
if ($domains.Count -gt 0) {
    $lines = @("# BEGIN LIFELOCK")
    foreach ($domain in $domains) {
        $safeDomain = ([string]$domain).Trim().ToLowerInvariant()
        if ($safeDomain -match '^[a-z0-9.-]+$') {
            $lines += "0.0.0.0 $safeDomain"
            $lines += ":: $safeDomain"
        }
    }
    $lines += "# END LIFELOCK"
    if ($lines.Count -gt 2) {
        $currentHosts = $currentHosts.TrimEnd() + [Environment]::NewLine + ($lines -join [Environment]::NewLine) + [Environment]::NewLine
    }
}
Set-Content -Path $hostsPath -Value $currentHosts -Encoding ASCII
