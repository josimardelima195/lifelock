$ErrorActionPreference = "Stop"
$root = Join-Path $env:APPDATA "LIFELOCK"
$backup = Join-Path $root "dns-backup.json"

if (Test-Path $backup) {
    $saved = Get-Content -Path $backup -Raw | ConvertFrom-Json
    foreach ($item in @($saved)) {
        $addresses = @($item.ServerAddresses | Where-Object { $_ })
        if ($addresses.Count -gt 0) {
            Set-DnsClientServerAddress -InterfaceIndex ([int]$item.InterfaceIndex) -ServerAddresses $addresses
        } else {
            Set-DnsClientServerAddress -InterfaceIndex ([int]$item.InterfaceIndex) -ResetServerAddresses
        }
    }
    Remove-Item -Path $backup -Force
} else {
    Get-NetAdapter | Where-Object { $_.Status -eq "Up" } | ForEach-Object {
        Set-DnsClientServerAddress -InterfaceIndex $_.ifIndex -ResetServerAddresses
    }
}
