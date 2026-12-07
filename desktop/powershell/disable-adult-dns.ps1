$ErrorActionPreference = "Stop"
$root = Join-Path $env:APPDATA "LIFELOCK"
$backup = Join-Path $root "dns-backup.json"
$hostsPath = Join-Path $env:SystemRoot "System32\drivers\etc\hosts"
$hostsBackup = Join-Path $root "hosts-backup.txt"

if (Test-Path $backup) {
    $saved = Get-Content -Path $backup -Raw | ConvertFrom-Json
    foreach ($item in @($saved)) {
        if ([string]$item.Dhcp -eq "Enabled") {
            Set-DnsClientServerAddress -InterfaceIndex ([int]$item.InterfaceIndex) -ResetServerAddresses
        } else {
            $addresses = @($item.ServerAddresses | Where-Object { $_ })
            if ($addresses.Count -gt 0) {
                Set-DnsClientServerAddress -InterfaceIndex ([int]$item.InterfaceIndex) -ServerAddresses $addresses
            } else {
                Set-DnsClientServerAddress -InterfaceIndex ([int]$item.InterfaceIndex) -ResetServerAddresses
            }
        }
    }
    Remove-Item -Path $backup -Force
} else {
    Get-NetAdapter | Where-Object { $_.Status -eq "Up" } | ForEach-Object {
        Set-DnsClientServerAddress -InterfaceIndex $_.ifIndex -ResetServerAddresses
    }
}

if (Test-Path $hostsPath) {
    $currentHosts = Get-Content -Path $hostsPath -Raw
    $currentHosts = [regex]::Replace($currentHosts, '(?ms)\r?\n?# BEGIN LIFELOCK.*?# END LIFELOCK\r?\n?', [Environment]::NewLine)
    Set-Content -Path $hostsPath -Value $currentHosts -Encoding ASCII
}
if (Test-Path $hostsBackup) { Remove-Item -Path $hostsBackup -Force }
