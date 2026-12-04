# Gateways no k3s (PoC local)

Cluster k3d (k3s) com 6 gateways em Deployments/Services NodePort e a API agregadora
lendo `deployments` e `pods` via ServiceAccount.

## Subir

```bash
chmod +x k8s/*.sh
k8s/up.sh
```

A UI em <http://localhost:4205> passa a listar os gateways do cluster, com
`k8s · 2/2 pods` e o botão **Testar** (front → Service → pod).

## Demonstração

```bash
kubectl -n apicenter get deploy,pods
curl -s 'http://localhost:4000/v1/gateways/status'
curl -s 'http://localhost:4000/v1/k8s/overview'

# INATIVO
kubectl -n apicenter scale deployment/gw-cadastro --replicas=0

# DOWN
kubectl -n apicenter patch deployment gw-cadastro -p '{"spec":{"strategy":{"type":"Recreate","rollingUpdate":null},"template":{"spec":{"containers":[{"name":"gateway","image":"nginx:nao-existe"}]}}}}'

# recuperar
kubectl -n apicenter patch deployment gw-cadastro -p '{"spec":{"strategy":{"type":"RollingUpdate"},"template":{"spec":{"containers":[{"name":"gateway","image":"nginx:1.27-alpine"}]}}}}'
kubectl -n apicenter scale deployment/gw-cadastro --replicas=2

# auto-cura
kubectl -n apicenter delete pod -l apicenter.io/gateway-id=1
```

## Encerrar

```bash
k8s/down.sh
docker compose -f ../MicroFrontend/docker-compose.yml start gateway-api
```
