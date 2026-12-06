#!/bin/sh
# Serve the project locally:  sh tests/serve.sh  ->  http://localhost:8000
cd "$(dirname "$0")/.." && python3 -m http.server 8000
