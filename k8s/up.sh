#!/usr/bin/env bash
set -euo pipefail

DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
RAIZ="$(dirname "$DIR")"
CLUSTER="apicenter"

if ! command -v k3d >/dev/null || ! command -v kubectl >/dev/null; then
  echo "Instale k3d e kubectl em ~/.local/bin antes de continuar."
  exit 1
fi

if docker ps --format '{{.Names}}' | grep -q 'microfrontend-dev-gateway-api-1'; then
  echo "Parando o gateway-api do docker compose para liberar a porta 4000..."
  docker compose -f "$DIR/../../MicroFrontend/docker-compose.yml" stop gateway-api >/dev/null 2>&1 || true
fi

if ! k3d cluster list | grep -q "^${CLUSTER} "; then
  echo "Criando cluster k3d ${CLUSTER}..."
  k3d cluster create --config "$DIR/cluster.yaml"
else
  echo "Cluster ${CLUSTER} já existe."
fi

k3d kubeconfig merge "$CLUSTER" -d >/dev/null
kubectl config use-context "k3d-${CLUSTER}" >/dev/null

if [[ -f /.dockerenv ]]; then
  servidor="$(kubectl config view --minify -o jsonpath='{.clusters[0].cluster.server}')"
  porta="${servidor##*:}"
  if [[ "$servidor" == *"0.0.0.0"* || "$servidor" == *"127.0.0.1"* ]]; then
    kubectl config set-cluster "k3d-${CLUSTER}" --server="https://host.docker.internal:${porta}" >/dev/null
  fi
fi

echo "Construindo a imagem da API..."
docker build -t apicenter/gateway-api:local "$RAIZ/mock-server" >/dev/null

echo "Importando a imagem da API para o cluster..."
k3d image import -c "$CLUSTER" apicenter/gateway-api:local >/dev/null

echo "Aplicando manifestos..."
kubectl apply -f "$DIR/rbac.yaml"
kubectl apply -f "$DIR/gateways.yaml"
kubectl apply -f "$DIR/gateway-api.yaml"

kubectl -n apicenter rollout status deployment/gw-pagamentos --timeout=120s
kubectl -n apicenter rollout status deployment/gateway-api --timeout=120s

echo
echo "Pronto. Endpoints:"
echo "  API agregada .... http://localhost:4000/v1/gateways?page=0&size=8"
echo "  Visão do cluster  http://localhost:4000/v1/k8s/overview"
echo "  Gateway 1 ....... http://localhost:30081/"
echo "  Gateway 2 ....... http://localhost:30082/"
echo
echo "Abra a UI em http://localhost:4205 e use o botão Testar em cada gateway."
