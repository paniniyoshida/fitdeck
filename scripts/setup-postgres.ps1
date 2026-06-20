# Создаёт БД и пользователя для FitCoach в локальном PostgreSQL
# Запуск: .\scripts\setup-postgres.ps1

param(
  [string]$AdminUser = "postgres",
  [string]$DbName = "fitcoach",
  [string]$DbUser = "fitcoach",
  [string]$DbPassword = "fitcoach"
)

$psql = "C:\Program Files\PostgreSQL\18\bin\psql.exe"
if (-not (Test-Path $psql)) {
  Write-Error "psql не найден. Установите PostgreSQL или укажите путь."
  exit 1
}

Write-Host "Подключение к PostgreSQL как '$AdminUser'..."
Write-Host "Введите пароль суперпользователя postgres (задавался при установке):"
& $psql -U $AdminUser -h localhost -d postgres -v ON_ERROR_STOP=1 -c @"
DO `$`$
BEGIN
  IF NOT EXISTS (SELECT FROM pg_roles WHERE rolname = '$DbUser') THEN
    CREATE USER $DbUser WITH PASSWORD '$DbPassword';
  END IF;
END
`$`$;

SELECT 'CREATE DATABASE $DbName OWNER $DbUser'
WHERE NOT EXISTS (SELECT FROM pg_database WHERE datname = '$DbName')\gexec

GRANT ALL PRIVILEGES ON DATABASE $DbName TO $DbUser;
"@

if ($LASTEXITCODE -ne 0) {
  Write-Error "Не удалось создать БД. Проверьте пароль postgres."
  exit 1
}

$url = "postgresql://${DbUser}:${DbPassword}@localhost:5432/${DbName}"
Write-Host ""
Write-Host "Готово! Добавьте в .env:"
Write-Host "DATABASE_URL=`"$url`""
