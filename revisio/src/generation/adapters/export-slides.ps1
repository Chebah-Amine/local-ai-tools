param(
    [Parameter(Mandatory)][string]$Source,
    [Parameter(Mandatory)][string]$Output
)
$ErrorActionPreference = 'Stop'
# Node decodes stderr as UTF-8, not as the OEM code page
[Console]::OutputEncoding = New-Object System.Text.UTF8Encoding $false

# PowerPoint has a single instance: one that was already running belongs to the user
$wasRunning = [bool](Get-Process -Name POWERPNT -ErrorAction SilentlyContinue)
try {
    $application = New-Object -ComObject PowerPoint.Application
}
catch {
    [Console]::Error.WriteLine($_.Exception.Message)
    exit 3
}

$presentation = $null
try {
    # ReadOnly, not Untitled, without a window
    $presentation = $application.Presentations.Open($Source, -1, 0, 0)
    foreach ($slide in $presentation.Slides) {
        $slide.Export((Join-Path $Output "$($slide.SlideIndex).png"), 'PNG')
    }
}
finally {
    if ($presentation) { $presentation.Close() }
    if (-not $wasRunning -and $application.Presentations.Count -eq 0) {
        $application.Quit()
    }
    [void][Runtime.InteropServices.Marshal]::ReleaseComObject($application)
}
