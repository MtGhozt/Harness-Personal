@echo off
rem Windows launcher for the SDD harness.
rem
rem Run it from YOUR project root so the harness resolves its config and
rem project paths relative to the current directory:
rem
rem   MyProject> C:\path\to\Harness-Personal\bin\harness.cmd <command> [args...]
rem
rem The script locates harness/run.ts relative to this file (one level up)
rem and keeps your working directory unchanged.
setlocal
node --experimental-strip-types "%~dp0..\harness\run.ts" %*
