[CmdletBinding()]
param(
    [string]$Figure,
    [switch]$Headed,
    [switch]$Package,
    [string[]]$Approve = @()
)

$ErrorActionPreference = 'Stop'
$repo = (Resolve-Path -LiteralPath (Join-Path $PSScriptRoot '../..')).ProviderPath
if (!$env:REPORT6_ARTIFACT_ROOT) { $env:REPORT6_ARTIFACT_ROOT = Join-Path $env:TEMP 'memora-report6/customer-web' }
if (!$env:REPORT6_BASE_URL) { $env:REPORT6_BASE_URL = 'http://localhost:5176' }
$root = [IO.Path]::GetFullPath($env:REPORT6_ARTIFACT_ROOT)
$normalizedRepo = $repo.TrimEnd('\', '/') + [IO.Path]::DirectorySeparatorChar
if (($root.TrimEnd('\', '/') + [IO.Path]::DirectorySeparatorChar).StartsWith($normalizedRepo, [StringComparison]::OrdinalIgnoreCase)) {
    throw 'Set REPORT6_ARTIFACT_ROOT to a directory outside the source checkout.'
}

if (!$Package) {
    Push-Location -LiteralPath $repo
    try {
        $arguments = @('node_modules/@playwright/test/cli.js', 'test', '--config', 'tests/report6/playwright.config.ts', '--workers=1')
        if ($Figure) { $arguments += @('-g', [regex]::Escape($Figure)) }
        if ($Headed) { $arguments += '--headed' }
        & node @arguments
        exit $LASTEXITCODE
    } finally { Pop-Location }
}

Add-Type -AssemblyName System.Drawing
Add-Type -AssemblyName System.IO.Compression
Add-Type -AssemblyName System.IO.Compression.FileSystem
$manifestPath = Join-Path $root 'capture-manifest.json'
$manifest = Get-Content -Raw -Encoding UTF8 -LiteralPath $manifestPath | ConvertFrom-Json
$screenshots = Join-Path $root 'screenshots'
[void][IO.Directory]::CreateDirectory($screenshots)
$utf8 = [Text.UTF8Encoding]::new($false)

function Assert-Png($file, $width, $height, $digest) {
    if ((Get-FileHash -LiteralPath $file -Algorithm SHA256).Hash -ine $digest) { throw "PNG hash mismatch for $file" }
    $bitmap = [Drawing.Bitmap]::new($file)
    try {
        if ($bitmap.RawFormat.Guid -ne [Drawing.Imaging.ImageFormat]::Png.Guid -or $bitmap.Width -ne $width -or $bitmap.Height -ne $height) {
            throw "Invalid PNG format or dimensions for $file"
        }
        $decoded = [Drawing.Bitmap]::new($bitmap.Width, $bitmap.Height)
        $graphics = [Drawing.Graphics]::FromImage($decoded)
        try { $graphics.DrawImageUnscaled($bitmap, 0, 0) }
        finally { $graphics.Dispose(); $decoded.Dispose() }
    } finally { $bitmap.Dispose() }
}

foreach ($name in $Approve) {
    $shot = $manifest.screenshots | Where-Object filename -ceq $name
    if (!$shot -or $shot.status -eq 'CAPTURED' -or $shot.reason -ne 'PNG candidate awaits visual review and promotion.') {
        throw "This entry has no pending PNG to approve: $name"
    }
    $candidatePath = Join-Path $root "review/$name"
    $candidate = Get-Content -Raw -Encoding UTF8 -LiteralPath "$candidatePath.json" | ConvertFrom-Json
    if ($candidate.filename -cne $name -or $candidate.commit -cne $manifest.commit -or $candidate.branch -cne $manifest.branch) {
        throw "Candidate source does not match the run: $name"
    }
    $expectedWidth = if ($shot.figure -eq '6.26') { 390 } else { 1440 }
    $expectedHeight = if ($shot.figure -eq '6.26') { 844 } else { 900 }
    if ($candidate.width -ne $expectedWidth -or $candidate.height -ne $expectedHeight) { throw "Unexpected viewport: $name" }
    Assert-Png $candidatePath $candidate.width $candidate.height $candidate.sha256
    [IO.File]::Copy($candidatePath, (Join-Path $screenshots $name), $false)
    $shot.status = 'CAPTURED'
    $shot.data_source = 'LIVE_TEST'
    $shot.reason = $null
    $shot.relative_path = "screenshots/$name"
    foreach ($field in @('width', 'height', 'sha256', 'captured_at')) { $shot.$field = $candidate.$field }
    [IO.File]::WriteAllText($manifestPath, ($manifest | ConvertTo-Json -Depth 8), $utf8)
}

$groups = @($manifest.screenshots | Group-Object figure | Sort-Object { [int]$_.Name.Split('.')[1] })
$captured = @($manifest.screenshots | Where-Object status -eq 'CAPTURED')
$blocked = @($manifest.screenshots | Where-Object status -eq 'BLOCKED')
$failed = @($manifest.screenshots | Where-Object status -eq 'FAILED')
$complete = @($groups | Where-Object { !($_.Group | Where-Object status -ne 'CAPTURED') })
$blockedFigures = @($groups | Where-Object { ($_.Group | Where-Object status -eq 'BLOCKED') -and !($_.Group | Where-Object status -eq 'FAILED') })
$failedFigures = @($groups | Where-Object { $_.Group | Where-Object status -eq 'FAILED' })
if ($groups.Count -ne 9 -or $manifest.screenshots.Count -ne 15) { throw 'Unexpected P01 figure or PNG count.' }
$requirements = @{
    '6.3' = 'Run against the live local My Memora route with working account BFF configuration.'
    '6.5' = 'Publish a storefront collection and ring with current catalog imagery and a compatible downloadable GLB.'
    '6.7' = 'Provide a published GLB and a stock-supported material, size and NONE package returning a current Commerce estimate.'
    '6.9' = 'Provide a signed-in QA owner, a saved disposable ring with thumbnail, and an approved disposable Design Code for its existing Cart ticket.'
    '6.11' = 'Provide an approved QA Gateway and quoteable NONE ring, plus a documentation-safe guest QA inbox for one real challenge.'
    '6.20' = 'Provide a signed-in QA owner and an owned order with Ring Items and at least one recorded activity event.'
    '6.25' = 'Provide an active opted-in FP/SW QA Memory card after handover, with PIN management and grant invitation enabled.'
    '6.26' = 'Provide a valid invitation to a separate test recipient, safe shared content, test inbox access, and an operator who knows the PIN.'
    '6.28' = 'Provide an owned QA claim for a delivered Ring Item with service, issue and status available.'
}

$counts = "$($complete.Count)/9 complete Figures. $($blockedFigures.Count) blocked, $($failedFigures.Count) with failed PNGs. $($captured.Count)/15 PNGs captured, $($blocked.Count) blocked, $($failed.Count) failed. $($captured.Count) LIVE_TEST, 0 MOCK, $($blocked.Count + $failed.Count) NONE."
$summary = [Collections.Generic.List[string]]::new()
$details = [Collections.Generic.List[string]]::new()
$summary.AddRange([string[]]@('# Report 6 P01 Customer Website', '', $counts, '', "Source $($manifest.repository), branch $($manifest.branch), commit $($manifest.commit).", '',
    'LIVE_TEST records an actual browser run against the configured app. Public forms and catalog reads can use the published Gateway. Protected evidence requires the approved QA Gateway. Desktop evidence uses 1440 x 900 at DPR 1 and light theme. Recipient evidence, when available, uses 390 x 844 at DPR 1.', '',
    '| Figure | Captured / required | Blocked | Failed |', '|---|---:|---:|---:|'))
$details.AddRange([string[]]@('# Report 6 P01 remaining work', '', $counts, '', '## Omitted PNGs', ''))
foreach ($group in $groups) {
    $success = @($group.Group | Where-Object status -eq 'CAPTURED').Count
    $groupBlocked = @($group.Group | Where-Object status -eq 'BLOCKED').Count
    $groupFailed = @($group.Group | Where-Object status -eq 'FAILED').Count
    $summary.Add("| $($group.Name) | $success / $($group.Count) | $groupBlocked | $groupFailed |")
    foreach ($shot in $group.Group | Where-Object status -ne 'CAPTURED') {
        $details.Add("- **$($shot.filename)** ($($shot.status), $($shot.data_source)). $($shot.reason)")
        $details.Add("  Needed. $($requirements[$shot.figure])")
    }
}
$summary.AddRange([string[]]@('', '## Omitted PNGs', ''))
foreach ($shot in $manifest.screenshots | Where-Object status -ne 'CAPTURED') { $summary.Add("- $($shot.filename). $($shot.reason)") }
$evidenceNotes = @($captured | Where-Object evidence_note)
if ($evidenceNotes.Count) {
    $summary.AddRange([string[]]@('', '## Evidence notes', ''))
    foreach ($shot in $evidenceNotes) { $summary.Add("- $($shot.filename). $($shot.evidence_note)") }
}
$summary.AddRange([string[]]@('', '## Rerun', '', 'Use the same external artifact root and checkout to resume. Already approved PNGs are preserved.', '', '```powershell',
    '$env:REPORT6_BASE_URL = ''http://localhost:5176''',
    '$env:REPORT6_ARTIFACT_ROOT = ''<same local run directory>''',
    'powershell -NoProfile -ExecutionPolicy Bypass -File scripts/quality/capture-report6.ps1',
    'powershell -NoProfile -ExecutionPolicy Bypass -File scripts/quality/capture-report6.ps1 -Figure 6.25',
    '```', '', 'The runner uses Playwright Chromium by default. Set `REPORT6_BROWSER_CHANNEL=msedge` when reproducing on installed Edge.', '',
    'Review candidates under `review/` at full resolution, then use `-Package -Approve` with the exact visually approved filenames. Repackage an already reviewed run with `-Package`.'))
$details.AddRange([string[]]@('', '## QA handoff', '',
    '- Start Next.js with the approved QA API bases and localhost account origin. Set `REPORT6_QA_GATEWAY_ORIGIN` to the approved non-production account Gateway origin. Guest Cart also needs the matching public QA Catalog origin. Confirm the server uses these settings before running protected cases.',
    '- Open a dedicated Chromium profile outside source with `npx.cmd playwright open --user-data-dir <external-profile> http://localhost:5176/profile`, sign in interactively, confirm owner access, and close the browser. Set `REPORT6_ACCOUNT_PROFILE` to that directory. Use the same browser channel for login and capture.',
    '- Identify QA records via `REPORT6_CART_RING`, `REPORT6_ORDER_NUMBER`, `REPORT6_CLAIM_NUMBER`, and `REPORT6_MEMORY_RING`. Supply a documentation-safe disposable code via `REPORT6_DISPOSABLE_DESIGN_CODE` and a QA inbox via `REPORT6_GUEST_QA_EMAIL`. Use only values safe to show in the raw PNG.',
    '- For Recipient, set `REPORT6_RECIPIENT_INTERACTIVE=1` and launch with `-Figure 6.26 -Headed`. Enter the invitation, email challenge and PIN directly in that separate browser. Show the authorized Memory content. Keep the owner browser profile separate.',
    '- Use the same artifact root and script command in `execution-summary.md`, with `-Figure` for a targeted retry. No session state, diagnostics or credentials belong in the ZIP.'))
[IO.File]::WriteAllLines((Join-Path $root 'execution-summary.md'), $summary, $utf8)
[IO.File]::WriteAllLines((Join-Path $root 'failure-details.md'), $details, $utf8)

$documents = @('capture-manifest.json', 'execution-summary.md', 'failure-details.md')
foreach ($shot in $manifest.screenshots) {
    $file = Join-Path $screenshots $shot.filename
    if ($shot.status -eq 'CAPTURED') { Assert-Png $file $shot.width $shot.height $shot.sha256 }
    elseif ((Test-Path -LiteralPath $file) -or $shot.relative_path -or $shot.sha256 -or $shot.captured_at) { throw "Omitted PNG has published artifacts: $($shot.filename)" }
}
$zipPath = Join-Path $root 'REPORT6-Customer-Web.zip'
$tempZip = "$zipPath.$([guid]::NewGuid().ToString('N')).tmp"
$zip = [IO.Compression.ZipFile]::Open($tempZip, [IO.Compression.ZipArchiveMode]::Create)
try {
    foreach ($entry in $documents + @($captured | ForEach-Object relative_path)) {
        [void][IO.Compression.ZipFileExtensions]::CreateEntryFromFile($zip, (Join-Path $root $entry), $entry)
    }
} finally { $zip.Dispose() }
$zip = [IO.Compression.ZipFile]::OpenRead($tempZip)
try {
    $expected = $documents + @($captured | ForEach-Object relative_path)
    if (Compare-Object ($expected | Sort-Object) ($zip.Entries.FullName | Sort-Object)) { throw 'ZIP entry list mismatch.' }
    foreach ($entry in $zip.Entries) {
        $stream = $entry.Open()
        $hasher = [Security.Cryptography.SHA256]::Create()
        try { $actual = [BitConverter]::ToString($hasher.ComputeHash($stream)).Replace('-', '') }
        finally { $stream.Dispose(); $hasher.Dispose() }
        if ($actual -ine (Get-FileHash -Algorithm SHA256 -LiteralPath (Join-Path $root $entry.FullName)).Hash) { throw "ZIP digest mismatch: $($entry.FullName)" }
    }
} finally { $zip.Dispose() }
Move-Item -LiteralPath $tempZip -Destination $zipPath -Force
Write-Output $counts
Write-Output $zipPath
