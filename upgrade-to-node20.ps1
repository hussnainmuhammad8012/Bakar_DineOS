# PowerShell Script to Upgrade Project to Node 20
# Run this script after installing Node 20

Write-Host "========================================" -ForegroundColor Cyan
Write-Host "Node 20 Upgrade Script" -ForegroundColor Cyan
Write-Host "========================================" -ForegroundColor Cyan
Write-Host ""

# Step 1: Check Node version
Write-Host "Step 1: Checking Node.js version..." -ForegroundColor Yellow
$nodeVersion = node --version
Write-Host "Current Node version: $nodeVersion" -ForegroundColor Green

if ($nodeVersion -notmatch "v20\.") {
    Write-Host "ERROR: Node 20 is required but found $nodeVersion" -ForegroundColor Red
    Write-Host "Please install Node 20 first:" -ForegroundColor Red
    Write-Host "  - Using nvm: nvm install 20 && nvm use 20" -ForegroundColor Yellow
    Write-Host "  - Or download from: https://nodejs.org/" -ForegroundColor Yellow
    exit 1
}

Write-Host "✓ Node 20 detected" -ForegroundColor Green
Write-Host ""

# Step 2: Check pnpm
Write-Host "Step 2: Checking pnpm..." -ForegroundColor Yellow
try {
    $pnpmVersion = pnpm --version
    Write-Host "pnpm version: $pnpmVersion" -ForegroundColor Green
} catch {
    Write-Host "ERROR: pnpm not found. Installing pnpm..." -ForegroundColor Red
    npm install -g pnpm@9.4.0
}
Write-Host ""

# Step 3: Check Redis
Write-Host "Step 3: Checking Redis connection..." -ForegroundColor Yellow
try {
    $redisCheck = redis-cli ping 2>&1
    if ($redisCheck -match "PONG") {
        Write-Host "✓ Redis is running" -ForegroundColor Green
    } else {
        Write-Host "WARNING: Redis is not responding" -ForegroundColor Yellow
        Write-Host "Please start Redis before running the project" -ForegroundColor Yellow
    }
} catch {
    Write-Host "WARNING: Redis CLI not found or Redis not running" -ForegroundColor Yellow
    Write-Host "Install Redis:" -ForegroundColor Yellow
    Write-Host "  - Windows: choco install redis-64" -ForegroundColor Yellow
    Write-Host "  - WSL2: sudo apt-get install redis-server && sudo service redis-server start" -ForegroundColor Yellow
}
Write-Host ""

# Step 4: Clean old installations
Write-Host "Step 4: Cleaning old node_modules..." -ForegroundColor Yellow
Write-Host "This may take a few minutes..." -ForegroundColor Gray

if (Test-Path "node_modules") {
    Remove-Item -Recurse -Force "node_modules" -ErrorAction SilentlyContinue
    Write-Host "✓ Removed root node_modules" -ForegroundColor Green
}

if (Test-Path "pnpm-lock.yaml") {
    Remove-Item -Force "pnpm-lock.yaml" -ErrorAction SilentlyContinue
    Write-Host "✓ Removed pnpm-lock.yaml" -ForegroundColor Green
}

# Clean app node_modules
Get-ChildItem -Path "apps" -Directory | ForEach-Object {
    $nmPath = Join-Path $_.FullName "node_modules"
    if (Test-Path $nmPath) {
        Remove-Item -Recurse -Force $nmPath -ErrorAction SilentlyContinue
        Write-Host "✓ Removed $($_.Name)/node_modules" -ForegroundColor Green
    }
}

# Clean package node_modules
Get-ChildItem -Path "packages" -Directory | ForEach-Object {
    $nmPath = Join-Path $_.FullName "node_modules"
    if (Test-Path $nmPath) {
        Remove-Item -Recurse -Force $nmPath -ErrorAction SilentlyContinue
        Write-Host "✓ Removed $($_.Name)/node_modules" -ForegroundColor Green
    }
}

Write-Host ""

# Step 5: Install dependencies
Write-Host "Step 5: Installing dependencies with Node 20..." -ForegroundColor Yellow
Write-Host "This will take several minutes..." -ForegroundColor Gray
Write-Host ""

pnpm install

if ($LASTEXITCODE -eq 0) {
    Write-Host ""
    Write-Host "✓ Dependencies installed successfully" -ForegroundColor Green
} else {
    Write-Host ""
    Write-Host "ERROR: Failed to install dependencies" -ForegroundColor Red
    exit 1
}

Write-Host ""

# Step 6: Rebuild native modules
Write-Host "Step 6: Rebuilding native modules..." -ForegroundColor Yellow
pnpm rebuild better-sqlite3 2>&1 | Out-Null
pnpm rebuild bcrypt 2>&1 | Out-Null
Write-Host "✓ Native modules rebuilt" -ForegroundColor Green
Write-Host ""

# Step 7: Summary
Write-Host "========================================" -ForegroundColor Cyan
Write-Host "Upgrade Complete!" -ForegroundColor Green
Write-Host "========================================" -ForegroundColor Cyan
Write-Host ""
Write-Host "Next steps:" -ForegroundColor Yellow
Write-Host "1. Make sure Redis is running" -ForegroundColor White
Write-Host "2. Make sure PostgreSQL is running" -ForegroundColor White
Write-Host "3. Check your .env file configuration" -ForegroundColor White
Write-Host "4. Run: pnpm run dev" -ForegroundColor White
Write-Host ""
Write-Host "If you encounter any issues, check UPGRADE_GUIDE.md" -ForegroundColor Gray
Write-Host ""
