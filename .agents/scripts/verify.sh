#!/usr/bin/env bash
# ==============================================================================
# verify.sh — Validador Completo de Qualidade (Next.js 16 + Drizzle)
#
# Localizado em: .agents/scripts/verify.sh
#
# Pipeline de Integridade:
#  1. Shadcn UI Compliance: Garante uso prioritário de @/components/ui/*
#  2. TypeScript Typecheck: pnpm typecheck (se existir) ou npx tsc --noEmit
#  3. ESLint: pnpm lint
#  4. Tests: pnpm test (se existir em package.json)
#  5. Next.js Production Build: pnpm build
#
# Uso:
#   ./.agents/scripts/verify.sh            # Executa todas as validações padrão
#   ./.agents/scripts/verify.sh --quick    # Pula o build (feedback rápido no TDD)
#   ./.agents/scripts/verify.sh --shadcn   # Apenas verificação Shadcn UI
#   ./.agents/scripts/verify.sh --typecheck
#   ./.agents/scripts/verify.sh --lint
#   ./.agents/scripts/verify.sh --test
#   ./.agents/scripts/verify.sh --build
#   ./.agents/scripts/verify.sh --e2e      # Inclui testes E2E (se test:e2e existir)
# ==============================================================================

set -eo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"

if [[ "$(basename "$(dirname "$SCRIPT_DIR")")" == ".agents" ]]; then
  REPO_ROOT="$(cd "$SCRIPT_DIR/../.." && pwd)"
else
  REPO_ROOT="$(cd "$SCRIPT_DIR/.." && pwd)"
fi
cd "$REPO_ROOT"

BOLD="\033[1m"
GREEN="\033[0;32m"
BLUE="\033[0;34m"
YELLOW="\033[0;33m"
RED="\033[0;31m"
CYAN="\033[0;36m"
RESET="\033[0m"

run_shadcn=true
run_typecheck=true
run_lint=true
run_test=true
run_build=true
run_e2e=false

for arg in "$@"; do
  case $arg in
    --quick|--fast)
      run_build=false
      ;;
    --shadcn)
      run_shadcn=true
      run_typecheck=false
      run_lint=false
      run_test=false
      run_build=false
      ;;
    --typecheck)
      run_shadcn=false
      run_typecheck=true
      run_lint=false
      run_test=false
      run_build=false
      ;;
    --lint)
      run_shadcn=false
      run_typecheck=false
      run_lint=true
      run_test=false
      run_build=false
      ;;
    --test)
      run_shadcn=false
      run_typecheck=false
      run_lint=false
      run_test=true
      run_build=false
      ;;
    --build)
      run_shadcn=false
      run_typecheck=false
      run_lint=false
      run_test=false
      run_build=true
      ;;
    --e2e)
      run_e2e=true
      ;;
    -h|--help)
      echo -e "${BOLD}Uso:${RESET} ./.agents/scripts/verify.sh [opções]"
      echo ""
      echo "  --quick, --fast   Pula o build de produção (iterações rápidas de TDD)"
      echo "  --shadcn          Executa apenas o validador Shadcn UI"
      echo "  --typecheck       Executa apenas TypeScript Typecheck"
      echo "  --lint            Executa apenas ESLint"
      echo "  --test            Executa apenas suíte de testes (se configurada)"
      echo "  --build           Executa apenas o build Next.js"
      echo "  --e2e             Executa também a suíte E2E (se configurada)"
      exit 0
      ;;
  esac
done

step() {
  echo -e "\n${BLUE}${BOLD}==>${RESET} ${BOLD}$1${RESET}"
}

success() {
  echo -e "${GREEN}✓ $1${RESET}"
}

error() {
  echo -e "${RED}✗ $1${RESET}" >&2
}

warning() {
  echo -e "${YELLOW}⚠ $1${RESET}"
}

has_pkg_script() {
  local script_name="$1"
  node -e 'const p=require("./package.json"); process.exit(p.scripts && p.scripts[process.argv[1]] ? 0 : 1)' "$script_name" 2>/dev/null
}

START_TIME=$(date +%s)

echo -e "\n${CYAN}${BOLD}=====================================================${RESET}"
echo -e "${CYAN}${BOLD}  VERIFICAÇÃO DE QUALIDADE E BUILD (NEXT.JS)         ${RESET}"
echo -e "${CYAN}${BOLD}=====================================================${RESET}"

if [ "$run_shadcn" = true ]; then
  step "[1/5] Shadcn UI Compliance Check (garantindo uso prioritário de @/components/ui/*)..."
  SHADCN_SCRIPT="$SCRIPT_DIR/check_shadcn_usage.py"
  if [ -f "$SHADCN_SCRIPT" ]; then
    if python3 "$SHADCN_SCRIPT"; then
      success "Componentes Shadcn UI validados com sucesso."
    else
      error "Falha na verificação de conformidade Shadcn UI."
      exit 1
    fi
  else
    warning "Script '$SHADCN_SCRIPT' não encontrado. Pulando etapa."
  fi
fi

HAS_PACKAGE_JSON=false
if [ -f "package.json" ]; then
  HAS_PACKAGE_JSON=true
fi

if [ "$HAS_PACKAGE_JSON" = false ] && { [ "$run_typecheck" = true ] || [ "$run_lint" = true ] || [ "$run_test" = true ] || [ "$run_build" = true ]; }; then
  echo ""
  warning "Aviso: 'package.json' não encontrado na raiz do projeto."
fi

if [ "$run_typecheck" = true ] && [ "$HAS_PACKAGE_JSON" = true ]; then
  step "[2/5] TypeScript Typecheck..."
  if has_pkg_script "typecheck"; then
    TYPECHECK_CMD=(pnpm typecheck)
  else
    TYPECHECK_CMD=(npx tsc --noEmit)
  fi
  if "${TYPECHECK_CMD[@]}"; then
    success "Typecheck passou sem erros de tipagem."
  else
    error "Falha no Typecheck TypeScript."
    exit 1
  fi
fi

if [ "$run_lint" = true ] && [ "$HAS_PACKAGE_JSON" = true ]; then
  step "[3/5] ESLint..."
  if pnpm lint; then
    success "ESLint passou sem erros."
  else
    error "Falha no ESLint."
    exit 1
  fi
fi

if [ "$run_test" = true ] && [ "$HAS_PACKAGE_JSON" = true ]; then
  step "[4/5] Test Suite..."
  if has_pkg_script "test"; then
    if pnpm test; then
      success "Suíte de testes passou com sucesso."
    else
      error "Falha nos testes."
      exit 1
    fi
  else
    warning "Script 'test' ainda não configurado em package.json. Pulando etapa."
  fi
fi

if [ "$run_build" = true ] && [ "$HAS_PACKAGE_JSON" = true ]; then
  step "[5/5] Next.js Production Build..."
  if pnpm build; then
    success "Build de produção gerado com sucesso."
  else
    error "Falha no Build de produção."
    exit 1
  fi
fi

if [ "$run_e2e" = true ] && [ "$HAS_PACKAGE_JSON" = true ]; then
  step "[E2E] End-to-End Tests..."
  if has_pkg_script "test:e2e"; then
    if pnpm test:e2e; then
      success "Testes E2E passaram com sucesso."
    else
      error "Falha nos testes E2E."
      exit 1
    fi
  else
    warning "Script 'test:e2e' ainda não configurado em package.json. Pulando etapa."
  fi
fi

END_TIME=$(date +%s)
ELAPSED=$((END_TIME - START_TIME))

echo -e "\n${GREEN}${BOLD}=====================================================${RESET}"
echo -e "${GREEN}${BOLD}  ✓ VERIFICAÇÃO CONCLUÍDA COM SUCESSO! (${ELAPSED}s)       ${RESET}"
echo -e "${GREEN}${BOLD}=====================================================${RESET}\n"
