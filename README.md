# LIFELOCK

LIFELOCK é uma aplicação gratuita para criar rotinas, proteger períodos de foco e reduzir o acesso a conteúdos e aplicações que distraem.

## Stack
- Vite + JavaScript para a interface web/PWA.
- Supabase Auth e Postgres com Row Level Security para contas, sincronização e parceiro de responsabilidade.
- Capacitor 7 e serviços nativos Android em Java.
- Electron para a aplicação de ambiente de trabalho Windows.
- GitHub Actions para testes, compilação e publicação de APK e instalador Windows.

## Desenvolvimento
1. npm install
2. npm test
3. npm run dev
4. npm run build

## Android
1. npm install
2. npm run build
3. npx cap add android
4. npx cap sync android
5. npm run android:install-native
6. cd android && ./gradlew assembleDebug

O workflow Android compila o APK em cada push para main. O ficheiro fica disponível como artefacto e release prévia no GitHub.

## Windows
O projeto desktop está em desktop/. O workflow build-windows.yml cria o instalador LIFELOCK Setup (.exe).

A aplicação Windows:
- Ajusta os DNS das placas de rede para Cloudflare Family (1.1.1.3 e 1.0.0.3), mediante autorização UAC de administrador.
- Guarda e restaura os DNS anteriores quando o utilizador desativa o filtro.
- Aplica domínios personalizados ao ficheiro hosts do Windows, com cópia de segurança e remoção das entradas LIFELOCK ao desativar.
- Monitoriza processos selecionados e encerra-os durante os horários definidos.
- Mantém-se na área de notificação e configura arranque no início de sessão.
- Pode pedir check-in no primeiro desbloqueio depois da hora de acordar, com confirmação ou seleção de fotografia.

Limitações Windows: o bloqueio de aplicações fecha processos periodicamente; não é uma política AppLocker nem impede que o utilizador encerre o LIFELOCK. A alteração de DNS e do ficheiro hosts exige autorização de administrador. O filtro não classifica conteúdo dentro de plataformas mistas e pode ser contornado por VPN ou DNS-over-HTTPS.

## Proteções Android no código
- O filtro de domínios usa o DNS Privado integrado do Android, sem criar um perfil VPN do LIFELOCK. O utilizador configura manualmente o nome de host `family.cloudflare-dns.com`; o app verifica esse estado quando possível.
- O DNS Privado familiar bloqueia domínios adultos conhecidos em todas as redes, mas não palavras em pesquisas, imagens, vídeos nem mensagens.
- Serviço de acessibilidade que identifica aplicações selecionadas abertas durante os horários definidos e durante uma sessão de foco temporizada, apresentando um ecrã de pausa.
- Exceções para chamadas, contactos, SMS, aplicações de emergência e relógio/despertador.
- Check-in opcional no primeiro desbloqueio depois da hora de acordar, com confirmação pessoal ou fotografia capturada pela aplicação de câmara do dispositivo.
- Parceiro de responsabilidade através de convite por e-mail/código e aprovação de pedidos de alteração de regras, protegido por RLS no Supabase.

## Limitações gerais
- DNS Privado filtra domínios adultos conhecidos; não classifica todas as imagens ou vídeos dentro de redes sociais.
- No Android, o DNS Privado pode ser alterado pelo próprio utilizador nas definições do sistema; o LIFELOCK não bloqueia definições do dispositivo.
- O check-in de fotografia é uma confirmação pessoal: o LIFELOCK não valida automaticamente se a fotografia mostra uma Bíblia, caderno ou atividade. A imagem não é enviada pelo LIFELOCK.
- O bloqueio de aplicações Android requer que o utilizador ative o serviço de acessibilidade. O Android pode permitir que o utilizador o desligue.
- A barreira opcional de desinstalação usa o administrador de dispositivo do Android e exige consentimento; a pessoa ainda pode desligá-lo nas Definições, usar modo de segurança ou repor o telefone.
- O parceiro de responsabilidade aprova alterações dentro do LIFELOCK; não impede que alguém desligue permissões diretamente nas definições do Android.
- Um APK comum não pode impedir absolutamente a sua própria desinstalação. Isso exige provisionamento do dispositivo como Device Owner (gestão do dispositivo), algo que não deve ser ativado sem consentimento explícito e configuração administrativa.
- Esta versão ainda não inclui uma aplicação iOS nativa. O LIFELOCK deve dizer isso claramente: um cliente iOS requer Family Controls/Managed Settings/DeviceActivity, entitlement aprovado pela Apple, autorização do utilizador e alvos de extensão Screen Time no Xcode. O site sozinho não bloqueia aplicações no iPhone.
- O APK gerado pelo workflow é de depuração e não é uma versão assinada para distribuição na Play Store.

## Mascotes e foco
- O cão e o leão são mascotes vetoriais animados por CSS, com opção de escolha nas Definições.
- No Android, iniciar uma sessão de foco também ativa o bloqueio temporizado das aplicações selecionadas, desde que o bloqueio de aplicações e o serviço de acessibilidade estejam ativos. Pausar, reiniciar ou concluir a sessão desativa o bloqueio temporário.
- Chamadas, SMS, câmara, definições do sistema, permissões e ecrã inicial são mantidos como exceções essenciais para evitar bloquear funções críticas do dispositivo.

## Backend
Projeto Supabase LIFELOCK: https://qbmifwyajssefdzxxkwo.supabase.co

Tabelas: public.lifelock_user_data, public.lifelock_partner_links e public.lifelock_unlock_requests. As políticas RLS limitam o acesso ao proprietário, ao parceiro convidado e aos pedidos destinados a cada um.

A chave publishable no cliente é pública por conceção. Nunca colocar service_role ou chaves secretas no frontend.

## Cadastro e mascote animado
- A criação de conta inicia a sessão imediatamente quando o projeto Supabase tem Confirm email desativado. Não é possível alterar essa opção pelo cliente público. Antes de desligá-la, revise os convites de parceiros que atualmente dependem do e-mail da conta: um endereço não verificado não comprova sua titularidade.
- Coloque o WebP animado original em `src/assets/lion-mascot.webp`. O Vite o incorpora automaticamente em todos os builds. Sem o ficheiro, o mascote vetorial anterior continua a funcionar.
- O armazenamento local está isolado pelo ID da conta. Os dados anteriormente sincronizados são recuperados do Supabase; a chave local antiga é mantida sem importação automática para evitar misturar contas.

## Extensão Chrome/Edge
Veja [extension/README.md](extension/README.md). Além dos domínios e páginas de distração, a extensão pode pausar URLs de pesquisa quando incluem termos editáveis, incluindo termos adultos. Esta verificação limita-se ao texto do URL em Google, Bing, DuckDuckGo e Yahoo; pode ter falsos positivos e não classifica imagens, vídeos ou resultados. As regras são locais e não substituem o filtro DNS nativo. As sessões de foco do Windows também utilizam a lista de processos selecionados, quando o bloqueador está ativo; guarde o trabalho antes de iniciar.

## Android distribution and Play Protect

Debug APKs are CI-only and are not published as downloadable Releases. A signed release APK is built only when these GitHub Actions repository secrets exist: `ANDROID_KEYSTORE_BASE64`, `ANDROID_KEYSTORE_PASSWORD`, `ANDROID_KEY_ALIAS`, and `ANDROID_KEY_PASSWORD`. Never commit the keystore or passwords to the repository. The signing key must be backed up securely and reused for every update to preserve Android update compatibility.

Generate a private key locally with Android Studio's Generate Signed Bundle/APK wizard or `keytool`, then add the keystore's base64 bytes and passwords under GitHub → Settings → Secrets and variables → Actions. A release signature does not guarantee Play Protect approval. Because LIFELOCK uses Accessibility and VPN capabilities, public distribution should go through Google Play Console internal testing and the required sensitive-permission declarations, privacy policy, and review. Do not instruct users to disable Play Protect.
