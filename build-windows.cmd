@echo off
setlocal
pushd "%~dp0frontend" || exit /b 1
call npm ci --ignore-scripts --no-audit --no-fund
if errorlevel 1 goto fail
call npm run build -- --outDir ../backend/webdist --emptyOutDir
if errorlevel 1 goto fail
cd /d "%~dp0backend" || goto fail
set "CGO_ENABLED=0"
set "GOOS=windows"
set "GOARCH=amd64"
go test -mod=readonly -tags portable .
if errorlevel 1 goto fail
go build -mod=readonly -tags portable -trimpath -buildvcs=false -ldflags="-s -w" -o "..\AI-Poker-Arena-windows-x64.exe" .
if errorlevel 1 goto fail
popd
echo Built AI-Poker-Arena-windows-x64.exe
exit /b 0

:fail
popd
echo Windows build failed. 1>&2
exit /b 1
