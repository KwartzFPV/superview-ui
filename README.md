# SuperView RS - UI

A beautiful, hardware-accelerated Graphical User Interface (GUI) for [superview-rs](https://github.com/i-rly-dc/superview-rs), the ultra-fast video stretching tool for CS2 / Valorant / FPS games.

This UI wrapper makes it incredibly easy to batch-process your game clips from 16:9 to 4:3 stretched (or any other resolution) using your GPU, without ever touching a command line.

## ? Features

- **Batch Processing**: Drag and drop multiple videos and convert them all in one click.
- **Hardware Acceleration**: Built-in support for NVIDIA (NVENC), AMD (AMF), and Intel (QSV) hardware encoders to process videos up to 10x faster.
- **Hardware Decoding**: Offload the video decoding to your GPU (`--hw-decode`) for even faster processing and lower CPU usage.
- **Smart Progress Tracking**: Real-time ETA and per-file progress bars, even during 2-pass "High Quality" supersampling conversions.
- **Visual Preview**: Built-in video player to compare the Original vs SuperView output side-by-side once the conversion is done.
- **Persistent Settings**: Your selected CRF, Encoder, and Output Folder are automatically saved for your next session.
- **Native Notifications**: Get a Windows notification when your batch export is finished.

## ?? Installation

1. Go to the [Releases](#) page.
2. Download the latest `SuperView RS Setup X.X.X.exe`.
3. Run the installer. On the first launch, the app will automatically download the required `superview-rs` binary.
4. Drag and drop your videos and click Convert!

## ??? Development / Build from source

If you want to build the UI yourself, you will need [Node.js](https://nodejs.org/) installed.

```bash
# Clone the repository
git clone https://github.com/your-username/superview-ui.git
cd superview-ui

# Install dependencies
npm install

# Run in development mode
npm start

# Build the Windows installer (.exe)
npm run build
```

## ?? Technologies

- [Electron](https://www.electronjs.org/) - Desktop framework
- HTML / CSS / Vanilla JS - UI and logic
- [superview-rs](https://github.com/i-rly-dc/superview-rs) - The core Rust engine

## ?? License

MIT License. See `LICENSE` for more information.
