const electronInstaller = require('electron-winstaller');

async function build() {
  try {
    await electronInstaller.createWindowsInstaller({
      appDirectory: './dist/SuperView RS-win32-x64',
      outputDirectory: './dist/installer',
      authors: 'SuperView RS',
      exe: 'SuperView RS.exe'
    });
    console.log('It worked!');
  } catch (e) {
    console.log('No dice: ' + e.message);
  }
}
build();
