$ErrorActionPreference = "Stop"
$root = Join-Path $env:APPDATA "LIFELOCK"
New-Item -ItemType Directory -Path $root -Force | Out-Null
$backup = Join-Path $root "dns-backup.json"

if (-not (Test-Path $backup)) {
    $current = Get-DnsClientServerAddress -AddressFamily IPv4 |
        Where-Object { $_.InterfaceAlias -notmatch "Loopback" } |
        Select-Object InterfaceIndex, InterfaceAlias, @{Name="ServerAddresses";Expression={ @($_.ServerAddresses) }}
    $current | ConvertTo-Json -Depth 5 | Set-Content -Path $backup -Encoding UTF8
}

$active = Get-NetAdapter | Where-Object { $_.Status -eq "Up" }
foreach ($adapter in $active) {
    Set-DnsClientServerAddress -InterfaceIndex $adapter.ifIndex -ServerAddresses @("1.1.1.3", "1.0.0.3")
}
