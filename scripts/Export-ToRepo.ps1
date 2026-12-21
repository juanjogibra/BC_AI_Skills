<#
.SYNOPSIS
  Copia las skills propias (solo su parte GENERICA), el subagente de pruebas y el script del navegador desde este PC
  al repositorio, ANONIMIZANDO (rutas de usuario y GUIDs de tenant).
  Repositorio publico: solo lo que sirva a cualquier consultor de BC en cualquier empresa (directriz del usuario 21/12/2026).
.DESCRIPTION
  - Skills: todas las carpetas de ~/.claude/skills excepto 'synced' (skills de Anthropic, se sincronizan solas).
  - Nunca exporta carpetas 'privado' (datos reales de clientes) ni 'empresa' (convenciones, herramientas, productos
    y forma de trabajar de la empresa).
  - No exporta CLAUDE.md global, la memoria ni el lanzador de herramientas internas: son de este equipo.
  - Al final busca restos sensibles (nombre de usuario, GUIDs) y falla si encuentra alguno.
.EXAMPLE
  powershell -ExecutionPolicy Bypass -File scripts\Export-ToRepo.ps1
  git add -A; git commit -m "Backup <fecha>"; git push
#>
param(
    [string]$ClaudeDir = (Join-Path $env:USERPROFILE '.claude'),
    [string]$BrowserDir = (Join-Path $env:USERPROFILE 'bc-browser')
)
$ErrorActionPreference = 'Stop'
$repo = Split-Path $PSScriptRoot -Parent
$userHome = $env:USERPROFILE
$homeFwd = $userHome -replace '\\', '/'
$memSlug = $userHome -replace '[:\\/]', '-'
$utf8 = New-Object System.Text.UTF8Encoding($false)
$guid = '[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}'
$binaryExt = '.png', '.jpg', '.jpeg', '.gif', '.zip', '.app', '.pdf', '.ico'

function Convert-Anon([string]$t) {
    # Metadatos de sesion de Claude Code (no sirven en otro PC)
    $t = [regex]::Replace($t, '(?m)^\s*originSessionId:.*\r?\n', '')
    $t = [regex]::Replace($t, [regex]::Escape($userHome), '{{USERPROFILE}}', 'IgnoreCase')
    $t = [regex]::Replace($t, [regex]::Escape($homeFwd), '{{USERPROFILE_FWD}}', 'IgnoreCase')
    $t = [regex]::Replace($t, [regex]::Escape($memSlug), '{{MEMORY_SLUG}}', 'IgnoreCase')
    $t = [regex]::Replace($t, $guid, '{{BC_TENANT_ID}}')
    return $t
}

function Export-File([string]$src, [string]$dst) {
    New-Item -ItemType Directory -Force -Path (Split-Path $dst) | Out-Null
    if ($binaryExt -contains [IO.Path]::GetExtension($src).ToLower()) { Copy-Item $src $dst -Force; return }
    $t = [IO.File]::ReadAllText($src)
    [IO.File]::WriteAllText($dst, (Convert-Anon $t), $utf8)
}

# Limpiar destino para reflejar borrados
foreach ($d in 'skills', 'claude', 'memory', 'bc-browser', 'agents') {
    $p = Join-Path $repo $d
    if (Test-Path $p) { Remove-Item $p -Recurse -Force }
}

# 1. Skills propias
$skillsDir = Join-Path $ClaudeDir 'skills'
Get-ChildItem $skillsDir -Directory | Where-Object { $_.Name -notin 'synced', '.trash' } | ForEach-Object {
    $skill = $_
    Get-ChildItem $skill.FullName -Recurse -File | ForEach-Object {
        $rel = $_.FullName.Substring($skill.FullName.Length + 1)
        if ($rel -match '(^|\\)(privado|empresa)(\\|$)') { return }
        Export-File $_.FullName (Join-Path $repo "skills\$($skill.Name)\$rel")
    }
}

# 2. CLAUDE.md global: NO se exporta (convenciones y forma de trabajar de la empresa).
# 2b. Subagentes propios (p. ej. bc-tester)
Get-ChildItem (Join-Path $ClaudeDir 'agents') -File -Filter *.md -ErrorAction SilentlyContinue |
    ForEach-Object { Export-File $_.FullName (Join-Path $repo "agents\$($_.Name)") }

# 3. Memoria: NO se exporta (contexto de la empresa y de sus clientes).

# 4. Script del navegador de pruebas (sin perfil ni salidas)
$browserScript = Join-Path $BrowserDir 'start-bc-browser.ps1'
if (Test-Path $browserScript) { Export-File $browserScript (Join-Path $repo 'bc-browser\start-bc-browser.ps1') }
# Los lanzadores de herramientas internas NO se exportan.

# 5. Control de restos sensibles
$userName = $env:USERNAME
$hits = Get-ChildItem -Path $repo -Recurse -File -Include *.md, *.ps1, *.json, *.txt, *.js, *.mjs |
    Where-Object { $_.FullName -notlike "*\scripts\*" -and $_.FullName -notlike "*\.git\*" } |
    Select-String -Pattern ([regex]::Escape($userName)), $guid, '~1\\'
# 5b. Terminos propios de la empresa (nomenclaturas, herramientas internas, productos): el repositorio es generico.
#     La lista esta en un fichero LOCAL ($ClaudeDir\export-terminos-empresa.txt, una regex por linea) para no publicarla.
$listaEmpresa = Join-Path $ClaudeDir 'export-terminos-empresa.txt'
if (-not (Test-Path $listaEmpresa)) { throw "Falta $listaEmpresa con los terminos de la empresa que no se pueden exportar." }
$empresa = Get-Content $listaEmpresa -Encoding UTF8 | Where-Object { $_.Trim() -and -not $_.StartsWith('#') }
$hits = @($hits) + @(Get-ChildItem -Path $repo -Recurse -File -Include *.md, *.ps1, *.json, *.txt, *.js, *.mjs |
    Where-Object { $_.FullName -notlike "*\.git\*" -and $_.FullName -notlike "$repo\scripts\*" } |
    Select-String -CaseSensitive -Pattern $empresa) | Where-Object { $_ }
if ($hits) {
    $hits | ForEach-Object { Write-Host "SENSIBLE: $($_.Path):$($_.LineNumber): $($_.Line.Trim())" }
    throw 'Hay datos sensibles o especificos de la empresa en la exportacion. Moverlos a la carpeta empresa/ o privado/ de la skill, o generalizarlos, antes de hacer commit.'
}
Write-Host 'Exportacion completada sin datos sensibles detectados. Revisa "git status" y haz commit/push.'
