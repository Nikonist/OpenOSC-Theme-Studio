@echo off
setlocal EnableDelayedExpansion
cd /d "%~dp0"
title OpenOSC Theme Studio - Build EXE
echo ============================================================
echo  OpenOSC Theme Studio v1.0 - native standalone EXE builder
echo  By Nikonist
echo ============================================================
echo.
echo Builds a REAL standalone Windows EXE
echo (Python + tkinter + Pillow - NO browser, NO WebView).
echo.

where python >nul 2>&1
if errorlevel 1 (
  echo ERROR: Python not found in PATH.
  echo Install Python 3.10+ from https://www.python.org/downloads/
  echo and check "Add python.exe to PATH" during setup.
  echo.
  pause
  exit /b 1
)

python -c "import tkinter" 2>nul
if errorlevel 1 (
  echo ERROR: tkinter is missing.
  echo Reinstall Python from python.org and enable tcl/tk.
  echo.
  pause
  exit /b 1
)

echo [1/3] Installing Pillow and PyInstaller...
python -m pip install --upgrade pip
python -m pip install Pillow pyinstaller
if errorlevel 1 (
  echo ERROR: pip install failed.
  pause
  exit /b 1
)

echo.
echo [2/3] Cleaning previous build...
if exist build rmdir /s /q build
if exist "dist\OpenOSC Theme Studio.exe" del /q "dist\OpenOSC Theme Studio.exe"

echo.
echo [3/3] Packaging one-file EXE (this can take a minute)...
pyinstaller --noconfirm --clean --onefile --windowed ^
  --name "OpenOSC Theme Studio" ^
  --add-data "_defaults_embed.py;." ^
  --add-data "_themes_embed.py;." ^
  --hidden-import PIL ^
  --hidden-import PIL.Image ^
  --hidden-import PIL.ImageDraw ^
  --hidden-import PIL.ImageFont ^
  --hidden-import PIL.ImageTk ^
  theme_studio_native.py

if errorlevel 1 (
  echo.
  echo ERROR: PyInstaller failed. Scroll up for details.
  pause
  exit /b 1
)

if not exist "dist\OpenOSC Theme Studio.exe" (
  echo.
  echo ERROR: EXE was not created.
  pause
  exit /b 1
)

echo.
echo ============================================================
echo  SUCCESS
echo  EXE: %cd%\dist\OpenOSC Theme Studio.exe
echo ============================================================
echo.
echo Double-click the EXE to run. No browser required.
echo.
pause
