# Fix Memory Issues for Electron Apps
# This script increases Node.js heap size to prevent out-of-memory errors

Write-Host "=== Fixing Memory Issues for Node 20 ===" -ForegroundColor Cyan
Write-Host ""

# Set Node.js heap size to 4GB
$env:NODE_OPTIONS = "--max-old-space-size=4096"

Write-Host "✓ Set NODE_OPTIONS=--max-old-space-size=4096" -ForegroundColor Green
Write-Host "  This increases Node.js heap from default 2GB to 4GB" -ForegroundColor Gray
Write-Host ""

# Fix Redis eviction policy
Write-Host "Fixing Redis eviction policy..." -ForegroundColor Yellow
$redisResult = docker exec compose-redis-1 redis-cli CONFIG SET maxmemory-policy noeviction 2>&1
if ($LASTEXITCODE -eq 0) {
    Write-Host "✓ Redis eviction policy set to 'noeviction'" -ForegroundColor Green
}
else {
    Write-Host "⚠ Could not update Redis policy (Redis may not be running)" -ForegroundColor Yellow
}
Write-Host ""

Write-Host "=== Starting Development Server ===" -ForegroundColor Cyan
Write-Host "With increased memory, all services should start successfully" -ForegroundColor Gray
Write-Host ""

# Start dev server
pnpm run dev
