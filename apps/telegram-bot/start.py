#!/usr/bin/env python3
"""Production VPS entrypoint — use with PM2 / systemd."""

from bot.main import main

if __name__ == "__main__":
    main()
