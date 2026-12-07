# LIFELOCK

LIFELOCK é uma aplicação gratuita para criar rotinas, proteger períodos de foco e reduzir o acesso a conteúdos e aplicações que distraem.

## Stack
- Vite + JavaScript para a interface web/PWA.
- Supabase Auth e Postgres com Row Level Security para contas, sincronização e parceiro de responsabilidade.
- Capacitor 7 para empacotamento Android.
- Módulos nativos Android em Java para VPN/DNS, bloqueio de aplicações, check-in de despertar e arranque após reinício.
- GitHub Actions para testes, compilação e publicação do APK de depuração.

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

O workflow GitHub Actions compila o APK em cada push para main. O ficheiro fica disponível como artefacto da execução e, em pushes para main, como release prévia no GitHub.

## Proteções Android no código
- Serviço VPN local que intercepta pedidos DNS IPv4 e encaminha-os para Cloudflare Family DNS (1.1.1.3), com bloqueio adicional de domínios personalizados.
- Serviço de acessibilidade que identifica aplicações selecionadas abertas durante os horários definidos e apresenta um ecrã de pausa.
- Exceções para chamadas, contactos, SMS, aplicações de emergência e relógio/despertador.
- Check-in opcional no primeiro desbloqueio depois da hora de acordar, com confirmação pessoal ou fotografia capturada pela aplicação de câmara do dispositivo.
- Parceiro de responsabilidade através de convite por e-mail/código e aprovação de pedidos de alteração de regras, protegido por RLS no Supabase.
- Regras de bloqueio guardadas localmente e tentativa de restauração da VPN após reinício, quando o utilizador autorizou a VPN.
- Permissões apresentadas e ativadas pelo próprio utilizador nas definições do Android.

## Limitações que não devem ser ocultadas
- DNS filtering bloqueia domínios adultos conhecidos; não classifica todas as imagens ou vídeos dentro de redes sociais, e pode ser contornado por DNS privado, DoH ou VPN externa.
- O check-in de fotografia é uma confirmação pessoal: o LIFELOCK não valida automaticamente se a fotografia mostra uma Bíblia, roupa ou se a pessoa saiu da cama. A imagem não é enviada pelo LIFELOCK.
- O bloqueio de aplicações requer que o utilizador ative o serviço de acessibilidade. O Android pode permitir que o utilizador o desligue.
- O parceiro de responsabilidade aprova alterações dentro do LIFELOCK; não impede que alguém desligue permissões diretamente nas definições do Android ou desinstale a aplicação.
- Um APK comum não pode impedir absolutamente a sua própria desinstalação. Isso exige provisionamento como dispositivo gerido/Device Owner.
- O módulo iOS precisa de APIs Screen Time/Family Controls e entitlements da Apple.
- O módulo Windows precisa de um instalador e serviços próprios para Windows; o APK Android não funciona no Windows.
- O APK gerado por este workflow é de depuração e não é uma versão assinada para distribuição na Play Store.

## Backend
Projeto Supabase LIFELOCK: https://qbmifwyajssefdzxxkwo.supabase.co

Tabelas: public.lifelock_user_data, public.lifelock_partner_links e public.lifelock_unlock_requests. As políticas RLS limitam o acesso ao proprietário, ao parceiro convidado e aos pedidos destinados a cada um.

A chave publishable no cliente é pública por conceção. Nunca colocar service_role ou chaves secretas no frontend.
