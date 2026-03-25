# API 测试脚本
# 使用 PowerShell 测试 API 接口

$baseUrl = "http://localhost:3000/api"

Write-Host "====================================" -ForegroundColor Cyan
Write-Host "智创 AI API 接口测试" -ForegroundColor Cyan
Write-Host "====================================" -ForegroundColor Cyan
Write-Host ""

# 1. 测试健康检查
Write-Host "1. 测试健康检查 GET /health" -ForegroundColor Yellow
$health = Invoke-RestMethod -Uri "http://localhost:3000/health" -Method Get
Write-Host "响应：" $health.status -ForegroundColor Green
Write-Host ""

# 2. 用户注册
Write-Host "2. 测试用户注册 POST /api/auth/register" -ForegroundColor Yellow
$registerData = @{
    username = "testuser"
    phone = "13800138000"
    password = "123456"
} | ConvertTo-Json

try {
    $registerResponse = Invoke-RestMethod -Uri "$baseUrl/auth/register" -Method Post -Body $registerData -ContentType "application/json"
    Write-Host "响应：" $registerResponse.message -ForegroundColor Green
    Write-Host "用户 ID:" $registerResponse.data.id -ForegroundColor Green
} catch {
    $errorResponse = $_.ErrorDetails.Message | ConvertFrom-Json
    Write-Host "错误：" $errorResponse.message -ForegroundColor Red
}
Write-Host ""

# 3. 用户登录
Write-Host "3. 测试用户登录 POST /api/auth/login" -ForegroundColor Yellow
$loginData = @{
    phone = "13800138000"
    password = "123456"
} | ConvertTo-Json

try {
    $loginResponse = Invoke-RestMethod -Uri "$baseUrl/auth/login" -Method Post -Body $loginData -ContentType "application/json"
    Write-Host "响应：" $loginResponse.message -ForegroundColor Green
    $token = $loginResponse.data.token
    Write-Host "Token: $($token.Substring(0, 50))..." -ForegroundColor Green
} catch {
    $errorResponse = $_.ErrorDetails.Message | ConvertFrom-Json
    Write-Host "错误：" $errorResponse.message -ForegroundColor Red
    $token = $null
}
Write-Host ""

# 4. 获取用户信息 (需要 Token)
if ($token) {
    Write-Host "4. 测试获取用户信息 GET /api/auth/me" -ForegroundColor Yellow
    $headers = @{
        "Authorization" = "Bearer $token"
    }
    
    try {
        $meResponse = Invoke-RestMethod -Uri "$baseUrl/auth/me" -Method Get -Headers $headers
        Write-Host "响应：" $meResponse.message -ForegroundColor Green
        Write-Host "用户名：" $meResponse.data.username -ForegroundColor Green
    } catch {
        $errorResponse = $_.ErrorDetails.Message | ConvertFrom-Json
        Write-Host "错误：" $errorResponse.message -ForegroundColor Red
    }
    Write-Host ""
    
    # 5. 生成内容
    Write-Host "5. 测试内容生成 POST /api/content/generate" -ForegroundColor Yellow
    $contentData = @{
        platform = "douyin"
        topic = "美妆教程"
        keywords = "化妆，护肤"
        style = "tutorial"
    } | ConvertTo-Json
    
    try {
        $contentResponse = Invoke-RestMethod -Uri "$baseUrl/content/generate" -Method Post -Body $contentData -ContentType "application/json" -Headers $headers
        Write-Host "响应：" $contentResponse.message -ForegroundColor Green
        Write-Host "内容 ID:" $contentResponse.data.id -ForegroundColor Green
    } catch {
        $errorResponse = $_.ErrorDetails.Message | ConvertFrom-Json
        Write-Host "错误：" $errorResponse.message -ForegroundColor Red
    }
    Write-Host ""
    
    # 6. 获取统计数据
    Write-Host "6. 测试获取统计数据 GET /api/stats" -ForegroundColor Yellow
    try {
        $statsResponse = Invoke-RestMethod -Uri "$baseUrl/stats" -Method Get -Headers $headers
        Write-Host "响应：" $statsResponse.message -ForegroundColor Green
        Write-Host "总生成次数：" $statsResponse.data.total -ForegroundColor Green
    } catch {
        $errorResponse = $_.ErrorDetails.Message | ConvertFrom-Json
        Write-Host "错误：" $errorResponse.message -ForegroundColor Red
    }
    Write-Host ""
    
    # 7. 获取模板列表
    Write-Host "7. 测试获取模板列表 GET /api/templates" -ForegroundColor Yellow
    try {
        $templatesResponse = Invoke-RestMethod -Uri "$baseUrl/templates" -Method Get
        Write-Host "响应：" $templatesResponse.message -ForegroundColor Green
        Write-Host "模板数量：" $templatesResponse.data.Count -ForegroundColor Green
    } catch {
        $errorResponse = $_.ErrorDetails.Message | ConvertFrom-Json
        Write-Host "错误：" $errorResponse.message -ForegroundColor Red
    }
    Write-Host ""
}

Write-Host "====================================" -ForegroundColor Cyan
Write-Host "测试完成!" -ForegroundColor Cyan
Write-Host "====================================" -ForegroundColor Cyan
