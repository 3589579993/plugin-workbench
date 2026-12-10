# Portable plugin runtimes

The source checkout and packaged Workbench use the same launchers. A first launch requires internet access to fetch pinned runtimes or Python packages. Later launches reuse the cached files under the corresponding plugin data folder. Platform and architecture must match an entry in the release manifest.

| Plugins | Runtime |
| --- | --- |
| BiliNote, changedetection.io, CowAgent | Python 3.13.11 and the plugin's committed dependency lock. BiliNote also downloads FFmpeg and may download a transcription model. CowAgent may need model credentials or channel configuration. |
| Memos, Pandoc, Vibe Kanban, Glance, yt-dlp | Fixed upstream builds verified with SHA-256. Windows ARM64 uses Windows x64 emulation for Pandoc and for the FFmpeg/FFprobe pair. |
| Paradev | Signed macOS release on Intel or Apple Silicon, and experimental Linux x64 AppImage. There is no official Windows desktop build. |
| BareHands Holo | Managed Python and a camera. Start the service, then open its stage and grant camera permission in the browser or operating system. |

If changedetection.io cannot provision native dependencies and Docker is available, it falls back to a pinned Docker image. Set `WB_CHANGEDETECTION_CONTAINER=1` in Workbench's launch environment to select Docker immediately. The Docker service binds to loopback and uses the same local datastore.

The catalog exposes the bundled adapter before its first download. Workbench preserves plugin data during updates. Workspace replacement stages and validates the next copy, and restores the previous copy if installation fails. Local development environments, binaries for older releases and application bundles are excluded when installing the managed launchers.

The **Portable plugins** GitHub workflow starts from a fresh Windows, macOS, or Linux checkout. It installs the runtimes, converts a Markdown document to DOCX, checks media executables and opens the BareHands stage over HTTP. A physical camera and model credentials require separate verification.
