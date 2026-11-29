# RETRO.DIAG // CRT Diagram Studio

A 100% client-side retro CRT computer diagram editor for generating glowing terminal-style **network topologies, VPN tunnels, distributed system architectures, and general flowcharts** — built with zero external runtime dependencies for instant loads on **3G** and powered by a **664-byte WebAssembly CRT post-processing module**.

## Features
- **Authentic Retro CRT Aesthetic**: Real per-pixel CRT barrel distortion, RGB chromatic aberration, phosphor scanlines, edge vignette, flat/isometric background grids, terminal prompt (`>_`), customizable watermark, and 4 phosphor themes (*Classic Phosphor*, *Amber Terminal*, *P31 Green CRT*, *Cyber Ice*).
- **23 Procedural Vector Components**:
  - *Network & Hardware (Isometric 3D)*: Server/VPS, Server Stack, Desktop PC, Laptop, Mobile Phone, Terminal Display, Network Switch, Wi-Fi AP/Router, Firewall/Gateway, Neon Internet Cloud, Cell Tower, Remote User.
  - *System Architecture*: Database, Load Balancer, Message Queue, Container/Pod, Auth/Security Shield.
  - *Flowchart & Annotations*: Process Box, Decision Diamond, Start/End Terminator, Input/Output Parallelogram, Callout Badge, Floating Label.
- **Zones & Connections**: Rectangular wireframe zones, isometric perspective subnet frames (`SUBNET: 192.168.1.0/24`), glowing holographic VPN/data tunnels (`==>`) with bends, directional chevrons (`>>>>`) and padlocks, orthogonal flowchart arrows (`-->`), solid lines (`---`), and dotted wireless arcs (`~~~`).
- **Visual + Bidirectional DSL**: Drag, drop, connect, and double-click edges to add bends visually, or toggle `</> DSL` to edit diagrams in clean RetroDiagram text syntax.
- **Export & Offline**: 2× Hi-DPI PNG (with WASM CRT post-processing), Vector SVG, JSON Save/Load, Shareable URL Hash (`#d=...`), `localStorage` auto-save, and an offline-first Service Worker.

## Running Locally
Serve the static directory with any HTTP server (no build step required):
```bash
python -m http.server 8765
# Open http://localhost:8765
```

## Rebuilding WASM & Running Benchmarks
```bash
node scripts/build-wasm.mjs   # Rebuilds & validates src/wasm/crt-fx.wasm (664 bytes)
node scripts/benchmark.mjs    # Verifies 3G gzipped payload, WASM vs JS speed, and DSL round-trip
```
