# SimStream

![License](https://img.shields.io/badge/license-MIT-blue.svg)
![Build](https://img.shields.io/badge/build-passing-brightgreen)
![Tauri](https://img.shields.io/badge/tauri-v2-orange)

SimStream is a fast and native utility application built with Tauri to download and seamlessly extract archives locally. It supports direct URLs, magnet links, and local files.

## Features
- **Native Performance**: Built on Rust and Tauri for near-instant launch times and minimal resource usage.
- **Universal Downloads**: Supports direct HTTP links and magnet links.
- **Archive Extraction**: Seamlessly extracts `.zip`, `.rar`, `.7z` and more.
- **Pinned Folders**: Save your most used extraction directories.

## Prerequisites
To build and develop SimStream, you will need:
- [Node.js](https://nodejs.org/) (v16+)
- [Rust](https://www.rust-lang.org/) (Latest stable)
- Build tools (Visual Studio C++ Build tools on Windows, Xcode on macOS)

## Installation & Development

1. **Clone the repository:**
   ```bash
   git clone https://github.com/theka/simstream.git
   cd simstream
   ```

2. **Install dependencies:**
   ```bash
   npm install
   ```

3. **Run in development mode:**
   ```bash
   npm run tauri dev
   ```

4. **Build for production:**
   ```bash
   npm run tauri build
   ```

## Contributing
We welcome contributions! Please see [CONTRIBUTING.md](CONTRIBUTING.md) for details on how to get started.

## License
This project is licensed under the MIT License - see the [LICENSE](LICENSE) file for details.
