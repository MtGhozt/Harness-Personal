# PowerShell launcher for the harness.
# Usage: C:\path\to\Harness-Personal\bin\harness.ps1 <command> [args...]
#
# Run it from your project root; the harness resolves its config and project
# paths relative to the current directory. This script locates harness\run.ts
# one level above itself and does NOT change the working directory.
$run = Join-Path (Split-Path $PSScriptRoot -Parent) 'harness\run.ts'
& node --experimental-strip-types $run @args
exit $LASTEXITCODE
