# Girassol na rede da empresa

## Servidor Windows

Use Node.js 24, Git para Windows com OpenSSL e o computador com IPv4 192.168.0.100. Reserve esse IP no roteador. Confira com ipconfig se a máscara é 255.255.255.0 e se os computadores têm IPs no mesmo intervalo. Não configure encaminhamento de portas na internet.

1. Feche o servidor antigo com Ctrl+C. No Git Bash, na pasta do projeto, execute os comandos abaixo.

   ```bash
   git pull --ff-only
   npm ci --include=dev
   npm run rede
   ```

2. O comando gera o build e inicia um servidor Node HTTPS diretamente em 192.168.0.100 na porta 5175. Use o mesmo endereço em todas as máquinas, inclusive no servidor. A janela precisa permanecer aberta. Depois de atualizar o código, reinicie com npm run rede. O comando npm run dev é apenas para desenvolvimento em localhost. Não adicione --host.
3. Mantenha SUPABASE_SECRET_KEY apenas na conta Windows do servidor, conforme [cadastro](CADASTRO.md). Se foi definida apenas por export, feche e abra terminais somente após torná-la permanente. Sem a chave, o cadastro fica indisponível. O login de contas existentes continua usando a chave pública.
4. No Firewall do Windows, permita conexões TCP de entrada na porta 5175 apenas no perfil Privado, limitadas aos endereços da equipe. Não exponha Vite, outras portas ou o servidor a redes públicas. Redes de visitantes isoladas podem não alcançar a rede cabeada.

## Certificado — primeira configuração

O servidor cria um certificado específico para o IP. A chave de emissão é descartada após assinar o certificado do servidor. Não é necessário contratar um serviço de certificados.

1. No servidor, abra pelo Windows + R a pasta `%USERPROFILE%\.girassol-tls\192.168.0.100`. O terminal indica o caminho exato. Copie **somente Girassol.crt** para um pendrive confiável. Não copie server.key, a pasta inteira nem arquivos de ambiente.
2. Em cada computador, inclusive no servidor, confira a impressão digital do arquivo recebido. No PowerShell, na pasta do certificado, use `Get-FileHash .\Girassol.crt -Algorithm SHA256`. Compare com a sequência exibida diretamente no servidor, ignorando os dois-pontos. Não instale se houver diferença. Um certificado raiz altera a confiança do Windows.
3. Dê dois cliques em Girassol.crt → Instalar Certificado → Usuário Atual → Colocar todos os certificados no repositório a seguir → Procurar → Autoridades de Certificação Raiz Confiáveis → Avançar → Concluir. Repita para cada usuário Windows autorizado. Em computadores gerenciados solicite a instalação ao administrador.
4. Feche e reabra Chrome ou Edge. Abra **https://192.168.0.100:5175**. Não prossiga se houver alerta de certificado. Confira data e hora, IP, arquivo instalado e usuário do Windows. O certificado do servidor vale 364 dias. Antes de vencer, pare o servidor, renomeie a pasta do IP para guardar a instalação antiga em segurança, reinicie e instale o novo certificado. Pelo certmgr.msc remova a autoridade antiga somente depois de identificá-la pela impressão digital correta.
5. O endereço novo requer um primeiro login em cada perfil de navegador. A sessão das antigas URLs HTTP ou localhost não é transferida. Use Sair em máquinas compartilhadas. Cada PC precisa de internet para consultar o Supabase.

## Limites de acesso

Por padrão, o cadastro aceita a mesma origem HTTPS e o IPv4 real do cliente no intervalo 192.168.0.x. Quem puder se cadastrar terá acesso às vendas da empresa. **Em Wi-Fi compartilhado, restrinja os IPs antes de iniciar**. No arquivo .env.local do servidor, inclua por exemplo `GIRASSOL_CADASTRO_IPS=192.168.0.101,192.168.0.102` substituindo pelos IPs reservados dos funcionários. O próprio servidor continua autorizado. Para cadastrar apenas no servidor, informe somente 192.168.0.100. A lista não restringe o login de quem já tem conta. Use o firewall para restringir todo o site. Há limite de cinco tentativas de cadastro por minuto por IP. Não use proxy reverso neste modo.

Se o IP do servidor mudar, defina GIRASSOL_IP em .env.local e reinicie. O servidor aceita IPv4 privado atribuído à máquina e clientes do mesmo intervalo /24. Será necessário instalar o certificado do novo IP. O banco, as contas e as vendas não mudam.

## Erros de login

A resposta invalid_credentials significa que o Supabase recusou a combinação enviada. Confirme o e-mail e use o olho no campo de senha em local privado para verificar o teclado. Não compartilhe a senha. Se persistir, confira a conta em Authentication → Users e use o fluxo de recuperação do Supabase com o responsável. A alteração de porta ou protocolo não muda a senha. Em caso de perfil ausente, confira a migração de perfis. Em caso de falha de conexão, verifique acesso à internet e ao Supabase no próprio PC.
