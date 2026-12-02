#!/bin/bash
set -e

apt-get update
apt-get install -y curl git build-essential python3 python3-pip

curl -fsSL https://deb.nodesource.com/setup_20.x | bash -
apt-get install -y nodejs

echo "Nodo $(hostname) listo"
node -v
python3 --version