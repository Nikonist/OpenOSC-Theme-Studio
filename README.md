OpenOSC Theme Studio v1.0  — native standalone desktop app
By Nikonist
================================================================================

REAL Windows EXE (Python + tkinter + Pillow). No browser / WebView.

BUILD THE EXE (Windows PC)
  1. Install Python 3.10+ from https://www.python.org/downloads/  (Add to PATH)
  2. Open the "source" folder
  3. Double-click:  build_native_exe.bat
  4. Wait for SUCCESS
  5. Run:  source\dist\OpenOSC Theme Studio.exe

FEATURES
  - 34 themes from the OpenOSC Theme Pack (click to apply)
  - Live device-style preview: Oscilloscope, Multimeter, Generator, Menu
  - Colour fine-tuning
  - Export theme.json for the device
  - Window opens high enough to stay above the Windows taskbar

APPLY ON DEVICE
  Copy theme.json to openosc\UI\theme.json
  Settings > Display > Appearance > Reload theme JSON
