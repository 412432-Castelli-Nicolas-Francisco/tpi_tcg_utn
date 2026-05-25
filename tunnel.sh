#!/bin/bash
echo "Conectando tunnel al server..."
ssh -N \
  -L 0.0.0.0:5433:localhost:5433 \
  -L 0.0.0.0:6379:localhost:6379 \
  -L 0.0.0.0:9000:localhost:9000 \
  -p 2222 sorias@capa8.servidin.net.ar
