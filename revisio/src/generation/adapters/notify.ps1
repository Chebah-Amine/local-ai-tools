param(
    [Parameter(Mandatory)][string]$Title,
    [Parameter(Mandatory)][string]$Text
)
# Keep this file ASCII: Windows PowerShell reads a script without BOM as ANSI
$ErrorActionPreference = 'Stop'
# Node decodes stderr as UTF-8, not as the OEM code page
[Console]::OutputEncoding = New-Object System.Text.UTF8Encoding $false

try {
    [void][Windows.UI.Notifications.ToastNotificationManager, Windows.UI.Notifications, ContentType = WindowsRuntime]
    [void][Windows.Data.Xml.Dom.XmlDocument, Windows.Data.Xml.Dom, ContentType = WindowsRuntime]

    # Application identifier of Windows PowerShell: a toast needs a registered one
    $appId = '{1AC14E77-02E7-4E5D-B744-2EB1AE5198B7}\WindowsPowerShell\v1.0\powershell.exe'
    $notifier = [Windows.UI.Notifications.ToastNotificationManager]::CreateToastNotifier($appId)
    $xml = New-Object Windows.Data.Xml.Dom.XmlDocument
    $xml.LoadXml('<toast><visual><binding template="ToastGeneric"><text/><text/></binding></visual></toast>')
    $nodes = $xml.GetElementsByTagName('text')
    [void]$nodes.Item(0).AppendChild($xml.CreateTextNode($Title))
    [void]$nodes.Item(1).AppendChild($xml.CreateTextNode($Text))
    $notifier.Show((New-Object Windows.UI.Notifications.ToastNotification $xml))

    # Show() silently drops the toast when notifications are disabled. Setting is
    # read afterwards: until the identifier has sent once, reading it throws
    # "element not found", which PowerShell turns into $null
    $setting = $notifier.Setting
    if ($null -ne $setting -and $setting -ne 'Enabled') {
        throw "Windows notifications are disabled ($setting)."
    }
}
catch {
    [Console]::Error.WriteLine($_.Exception.Message)
    exit 1
}
