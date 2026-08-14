# SuperView RS - UI

A beautiful, hardware-accelerated Graphical User Interface (GUI) for [superview-rs](https://github.com/i-rly-dc/superview-rs), an ultra-fast video stretching tool. 

## ?? What is this tool?

This tool replicates the famous "SuperView" digital lens effect popularized by GoPro. 
If you shoot video with an action camera (like a **DJI Action 2**, GoPro, or Insta360) in a 4:3 format to capture the maximum sensor area, this tool allows you to stretch that footage into a standard 16:9 widescreen format **dynamically**.

Unlike a simple linear stretch that makes everything look wide and distorted, SuperView keeps the center of the image relatively undistorted and progressively stretches the edges of the frame to fill the 16:9 aspect ratio. It's the perfect way to get that immersive, wide FOV look without losing the top and bottom of your sensor.

This UI wrapper makes it incredibly easy to batch-process your clips using your GPU, without ever touching a command line!

## ? Features

- **Batch Processing**: Drag and drop multiple videos and convert them all in one click.
- **Hardware Acceleration**: Built-in support for NVIDIA (NVENC), AMD (AMF), and Intel (QSV) hardware encoders to process videos up to 10x faster.
- **Hardware Decoding**: Offload the video decoding to your GPU (`--hw-decode`) for even faster processing and lower CPU usage.
- **Smart Progress Tracking**: Real-time ETA and per-file progress bars, even during 2-pass "High Quality" supersampling conversions.
- **Visual Preview**: Built-in video player to compare the Original vs SuperView output side-by-side once the conversion is done.
- **Persistent Settings**: Your selected CRF, Encoder, and Output Folder are automatically saved for your next session.
- **Native Notifications**: Get a Windows notification when your batch export is finished.

## ?? Installation

1. Go to the [Releases](https://github.com/KwartFPV/superview-ui/releases) page.
2. Download the latest `SuperView RS Setup X.X.X.exe`.
3. Run the installer. On the first launch, the app will automatically download the required `superview-rs` binary.
4. Drag and drop your videos and click Convert!

## ??? Development / Build from source

If you want to build the UI yourself, you will need [Node.js](https://nodejs.org/) installed.

```bash
# Clone the repository
git clone https://github.com/KwartFPV/superview-ui.git
cd superview-ui

# Install dependencies
npm install

# Run in development mode
npm start

# Build the Windows installer (.exe)
npm run build
```

## ?? Credits

- The underlying engine **[superview-rs](https://github.com/i-rly-dc/superview-rs)** was developed by **[i-rly-dc](https://github.com/i-rly-dc)**. All the math, Rust performance, and heavy lifting comes from their amazing tool!
- This graphical interface (UI) was **Vibe Coded** by [KwartFPV](https://github.com/KwartFPV) with the help of AI.

## ?? License

MIT License. See `LICENSE` for more information.
