; SuperView RS — NSIS Installer Script
; Génère un installateur one-click sans signature de code requise

Unicode True

!define APP_NAME    "SuperView RS"
!define APP_VERSION "1.0.0"
!define APP_EXE     "SuperView RS.exe"
!define INSTALL_DIR "$LOCALAPPDATA\SuperView RS"

Name "${APP_NAME} ${APP_VERSION}"
OutFile "dist\SuperView RS Setup.exe"
InstallDir "${INSTALL_DIR}"
RequestExecutionLevel user
SetCompressor /SOLID lzma
ShowInstDetails hide

; Modern UI
!include "MUI2.nsh"
!define MUI_ABORTWARNING
!define MUI_ICON "assets\icon.ico"
!define MUI_UNICON "assets\icon.ico"
!define MUI_BGCOLOR "0D1117"
!define MUI_TEXTCOLOR "FFFFFF"

!insertmacro MUI_PAGE_DIRECTORY
!insertmacro MUI_PAGE_INSTFILES
!insertmacro MUI_UNPAGE_INSTFILES
!insertmacro MUI_LANGUAGE "French"

Section "Install"
  SetOutPath "$INSTDIR"
  
  ; Copy all app files
  File /r "dist\SuperView RS-win32-x64\*.*"
  
  ; Write uninstaller
  WriteUninstaller "$INSTDIR\Uninstall.exe"
  
  ; Start menu shortcut
  CreateDirectory "$SMPROGRAMS\SuperView RS"
  CreateShortcut "$SMPROGRAMS\SuperView RS\SuperView RS.lnk" "$INSTDIR\${APP_EXE}"
  CreateShortcut "$SMPROGRAMS\SuperView RS\Désinstaller.lnk" "$INSTDIR\Uninstall.exe"
  
  ; Desktop shortcut
  CreateShortcut "$DESKTOP\SuperView RS.lnk" "$INSTDIR\${APP_EXE}"
  
  ; Registry for uninstall
  WriteRegStr HKCU "Software\Microsoft\Windows\CurrentVersion\Uninstall\SuperViewRS" "DisplayName" "${APP_NAME}"
  WriteRegStr HKCU "Software\Microsoft\Windows\CurrentVersion\Uninstall\SuperViewRS" "UninstallString" "$INSTDIR\Uninstall.exe"
  WriteRegStr HKCU "Software\Microsoft\Windows\CurrentVersion\Uninstall\SuperViewRS" "DisplayVersion" "${APP_VERSION}"
  WriteRegStr HKCU "Software\Microsoft\Windows\CurrentVersion\Uninstall\SuperViewRS" "Publisher" "SuperView RS"
  
  ; Launch app after install
  Exec '"$INSTDIR\${APP_EXE}"'
SectionEnd

Section "Uninstall"
  Delete "$DESKTOP\SuperView RS.lnk"
  Delete "$SMPROGRAMS\SuperView RS\SuperView RS.lnk"
  Delete "$SMPROGRAMS\SuperView RS\Désinstaller.lnk"
  RMDir  "$SMPROGRAMS\SuperView RS"
  RMDir /r "$INSTDIR"
  DeleteRegKey HKCU "Software\Microsoft\Windows\CurrentVersion\Uninstall\SuperViewRS"
SectionEnd
