@echo off
chcp 65001 > nul
cls
echo =========================================================================
echo    HỆ THỐNG GIÁM SÁT SỨC KHỎE VÀ CẢNH BÁO TÉ NGÃ (CAREGUARD PRO)
echo =========================================================================
echo.
echo  Chọn chế độ khởi chạy:
echo    [1] Khởi chạy toàn bộ hạ tầng bằng DOCKER (Mosquitto + Backend + Web)
echo    [2] Khởi chạy Backend cục bộ (Node.js + Embedded MQTT Broker)
echo    [3] Chạy Kịch bản Mô phỏng kiểm thử dữ liệu (Simulator Test Script)
echo    [4] Thoát
echo.
set /p opt="Nhập lựa chọn của bạn [1-4]: "

if "%opt%"=="1" goto run_docker
if "%opt%"=="2" goto run_backend
if "%opt%"=="3" goto run_sim
if "%opt%"=="4" goto exit_script

:run_docker
echo.
echo [*] Đang khởi chạy Docker Compose...
docker-compose up -d
echo.
echo [OK] Hạ tầng Docker đã khởi chạy thành công!
echo   - Web Dashboard:    http://localhost:3000
echo   - Backend REST API: http://localhost:5000/api
echo   - MQTT Broker:      localhost:1883
echo.
pause
goto exit_script

:run_backend
echo.
echo [*] Đang khởi chạy Backend Node.js...
cd backend
node src/index.js
pause
goto exit_script

:run_sim
echo.
echo [*] Đang chạy kịch bản kiểm thử giả lập dữ liệu sinh hiệu & té ngã...
node scripts/test_telemetry_simulator.js
echo.
pause
goto exit_script

:exit_script
exit
