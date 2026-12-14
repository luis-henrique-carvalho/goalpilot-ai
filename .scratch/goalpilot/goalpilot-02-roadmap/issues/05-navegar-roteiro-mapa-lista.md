# 05: Navegar pelo roteiro em mapa ou lista

**What to build:** A pessoa explora uma versão do roteiro por vez em um mapa mental ou em uma lista equivalente, no computador e no celular, preservando o acesso aos fluxos existentes de edição, geração e aprovação.

**Blocked by:** None (can start immediately).

**Status:** ready-for-agent

- [ ] Exibir a meta no centro e marcos posicionados automaticamente, numerados em ordem de prazo; mostrar desafios da semana atual ao expandir cada marco, sem representar dependências ou conclusão inexistentes.
- [ ] Usar React Flow com nós e conexões compatíveis com o design system existente, mantendo os temas claro e escuro, a navegação global e os idiomas português e inglês.
- [ ] Permitir selecionar nós e consultar detalhes no painel da página; no celular, usar painel inferior e preservar a posição e o zoom após fechá-lo.
- [ ] Oferecer zoom, deslocamento e reenquadramento; no celular, deslocar o mapa por gestos dentro dele sem impedir a rolagem da página fora dele. Não permitir arrastar nem salvar posições de nós.
- [ ] Disponibilizar alternativa em lista com os mesmos dados e ações em ambos os formatos; lembrar a última escolha no dispositivo e continuar funcionando sem armazenamento local.
- [ ] Abrir o roteiro vigente quando existir, identificar propostas e permitir alternar versões; preservar geração, erros, retry, leitura sem assinatura e os fluxos atuais de edição e aprovação.
- [ ] Exibir resumo compacto da carga planejada e disponível com detalhes por dia e compromissos de outras metas, respeitando o fuso e a agenda atuais.
- [ ] Cobrir uso por teclado e leitor de tela, tamanhos móveis e desktop, temas, idiomas, títulos longos, ausência de desafios e roteiros até os limites existentes, sem conteúdo necessário oculto ou sobreposto.

## Referência

[Especificação da reformulação](../spec.md#reformulação-visual-do-roteiro).
