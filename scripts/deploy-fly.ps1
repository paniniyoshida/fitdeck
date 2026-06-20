# Fly.io deploy helper (Windows)
# Запуск: .\scripts\deploy-fly.ps1

Write-Host "=== FitCoach → Fly.io ===" -ForegroundColor Cyan
Write-Host ""

if (-not (Get-Command fly -ErrorAction SilentlyContinue)) {
    Write-Host "flyctl не установлен. Выполните:" -ForegroundColor Yellow
    Write-Host '  powershell -Command "iwr https://fly.io/install.ps1 -useb | iex"'
    exit 1
}

if (-not (Test-Path "fly.toml")) {
    Write-Host "fly.toml не найден. Запустите из корня проекта D:\fitnes" -ForegroundColor Red
    exit 1
}

Write-Host "1. fly auth login"
Write-Host "2. fly launch   (если ещё не делали)"
Write-Host "3. fly secrets set DATABASE_URL=... BOT_TOKEN=... JWT_SECRET=..."
Write-Host "4. fly deploy"
Write-Host ""
Write-Host "Подробно: DEPLOY.md"
Write-Host ""

$go = Read-Host "Запустить fly deploy сейчас? (y/n)"
if ($go -eq 'y') {
    fly deploy
    Write-Host ""
    Write-Host "Логи: fly logs" -ForegroundColor Green
}
