# DEV ROADMAP FUSION 1.0 · COM-00.01

| Etapa | Situação |
|---|---|
| COM-01.01 a 01.05 · SP01 | Fundação, SQL, autenticação, Titanium e responsividade implementados localmente. Auth depende de validação externa. |
| COM-02.01 a 02.05 · SP02 | Formulário, finanças, transações, painel e correções verificados no ambiente isolado. |
| COM-03.01 a 03.05 · SP03 | Consolidação, PDFs, filtros e conferência local concluídos. |
| COM-04.01 e 04.03 | Revisão técnica e refinamento local realizados. |
| COM-04.02 | Integração local executada. Falta projeto Supabase autorizado para validar o serviço real. |
| COM-04.04 e 04.05 | Publicação e homologação pendentes. |

SAVE POINT local COM-SP03. Há 17 de 20 etapas com entrega local, equivalentes a 85% pelo peso do cronograma. COM-SP-FINAL continua aberto. Retome pela validação externa em docs/DEPLOYMENT.md. Confirme usuários, administradores, nome comercial e eventual logomarca antes da publicação. O primeiro lote foi enviado à main. Deploy e homologação permanecem pendentes.


## Revisão Girassol

Desktop a partir de 900 px, login por e-mail e senha, novo cabeçalho SVG, carregamento animado e autoria nas vendas. Nome de projeto opcional no banco e removido da interface. O link remoto da CLI aguarda autorização do Supabase. Para retomar, confira [o guia do banco](../supabase/README.md), valide o perfil, o login real e o painel zerado antes de usar a aplicação. Não insira fixtures no banco da empresa.

## Cadastro, autoria e sessão

A aplicação mantém sessão por navegador, oferece cadastro via servidor privado e solicita a identificação de perfis antigos. Aplique a migração de perfis e configure a chave no servidor conforme [o guia](CADASTRO.md). Validação no serviço de produção ainda pendente.

## Rede interna

Implementados servidor HTTPS em porta 5175, certificado por IP, cadastro restrito à rede, visibilidade de senha e diagnóstico de login. Testes de integração com identidade simulada aprovados em Linux. Pendente instalação dos certificados e teste com as contas reais nos computadores Windows. Veja [REDE.md](REDE.md).

## Custos de projetos

Implementados os lançamentos de despesas, os cinco indicadores, os relatórios e a restrição da mão de obra a novos projetos. Implantação na empresa depende da migração 20260604000000 e da atualização do servidor.

## Data da venda

Campo de data, correções, histórico, períodos mensais, gráficos e PDFs implementados. A instalação na empresa requer a migração 20260605000000 antes da atualização do servidor.
