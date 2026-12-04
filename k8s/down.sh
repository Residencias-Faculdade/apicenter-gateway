#!/usr/bin/env bash
set -euo pipefail

CLUSTER="${1:-apicenter}"

if k3d cluster list | grep -q "^${CLUSTER} "; then
  k3d cluster delete "$CLUSTER"
else
  echo "Cluster ${CLUSTER} não existe."
fi
