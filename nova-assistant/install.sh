#!/bin/bash
set -e

echo "=== Nova Assistant Installation Started ==="

# BASE PATH (current directory)
BASE_DIR="$(pwd)"

echo "Using base directory: $BASE_DIR"

echo "=== Creating folder structure ==="

mkdir -p "$BASE_DIR/ringbuffer/audio"
mkdir -p "$BASE_DIR/ringbuffer/video"
mkdir -p "$BASE_DIR/logs"

chmod -R 777 "$BASE_DIR/ringbuffer"
chmod -R 777 "$BASE_DIR/logs"

# echo "=== Making recorder scripts executable ==="

# chmod +x "$BASE_DIR/recorder/recorder.sh"
# chmod +x "$BASE_DIR/recorder/cleanup.sh"

# echo "=== Installing systemd services ==="

# # VIDEO RECORDER SERVICE
# sudo tee /etc/systemd/system/nova-video.service > /dev/null <<EOF
# [Unit]
# Description=Nova Video Recorder
# After=network.target

# [Service]
# Type=simple
# WorkingDirectory=$BASE_DIR/recorder
# ExecStart=/bin/bash $BASE_DIR/recorder/recorder.sh video
# Restart=always
# User=pi

# [Install]
# WantedBy=multi-user.target
# EOF

# # AUDIO RECORDER SERVICE
# sudo tee /etc/systemd/system/nova-audio.service > /dev/null <<EOF
# [Unit]
# Description=Nova Audio Recorder
# After=network.target

# [Service]
# Type=simple
# WorkingDirectory=$BASE_DIR/recorder
# ExecStart=/bin/bash $BASE_DIR/recorder/recorder.sh audio
# Restart=always
# User=pi

# [Install]
# WantedBy=multi-user.target
# EOF

# # CLEANUP SERVICE
# sudo tee /etc/systemd/system/nova-cleanup.service > /dev/null <<EOF
# [Unit]
# Description=Delete old audio/video segments (Nova Ringbuffer)

# [Service]
# Type=oneshot
# ExecStart=/bin/bash $BASE_DIR/recorder/cleanup.sh
# EOF

# # CLEANUP TIMER (runs every 30 seconds)
# sudo tee /etc/systemd/system/nova-cleanup.timer > /dev/null <<EOF
# [Unit]
# Description=Run Nova Ringbuffer Cleanup Every 30 Seconds

# [Timer]
# OnBootSec=10
# OnUnitActiveSec=30

# [Install]
# WantedBy=timers.target
# EOF

# # BUN SERVER SERVICE
# sudo tee /etc/systemd/system/nova-server.service > /dev/null <<EOF
# [Unit]
# Description=Nova Bun Server
# After=network.target

# [Service]
# Type=simple
# WorkingDirectory=$BASE_DIR/server
# ExecStart=/usr/local/bin/bun run src/main.ts
# Restart=always
# EnvironmentFile=$BASE_DIR/.env
# User=pi

# [Install]
# WantedBy=multi-user.target
# EOF

# echo "=== Reloading systemd ==="
# sudo systemctl daemon-reload

# echo "=== Enabling services ==="
# sudo systemctl enable nova-video
# sudo systemctl enable nova-audio
# sudo systemctl enable nova-cleanup.timer
# sudo systemctl enable nova-server

# echo "=== Starting services ==="
# sudo systemctl start nova-video
# sudo systemctl start nova-audio
# sudo systemctl start nova-cleanup.timer
# sudo systemctl start nova-server

# echo "=== Nova Assistant installation complete! ==="
# echo "Logs: tail -f $BASE_DIR/logs/*.log"
