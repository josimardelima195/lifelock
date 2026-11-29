# LIFELOCK

Aplicação web progressiva para organização de hábitos, rotinas, foco e acompanhamento pessoal.

## Tecnologias
- Vite e JavaScript
- Supabase Auth e Postgres com Row Level Security
- Capacitor 7 para empacotamento Android
- Vercel para hospedagem web

## Desenvolvimento
1. npm install
2. npm run dev
3. npm run build

## Android
1. npm install
2. npm run build
3. npx cap add android
4. npx cap sync android
5. cd android && ./gradlew assembleDebug

O workflow GitHub Actions tenta compilar um APK de depuração em cada push para main. O APK fica disponível como artefacto da execução do workflow.

## Backend
Projeto Supabase LIFELOCK independente: https://qbmifwyajssefdzxxkwo.supabase.co
Tabela: public.lifelock_user_data
RLS: cada utilizador só lê e altera a própria linha.

A chave publishable é pública por conceção. Nunca colocar service_role ou chaves secretas no frontend.

## Estado desta versão
Implementados: autenticação por e-mail e palavra-passe, onboarding, cálculo estimado de tempo, rotina, tarefas, hábitos, modo foco, estatísticas básicas, exportação local e sincronização Supabase.

Ainda não implementados ou testados: bloqueio real de outras aplicações, filtragem de sites e conteúdo adulto, classificação de imagens e vídeos, proteção contra desinstalação, notificações garantidas em segundo plano, iOS, Windows e extensões de navegador. O modo foco desta versão não bloqueia outras aplicações do dispositivo.

Não utilizar como bloqueador completo até os módulos nativos serem desenvolvidos e testados em dispositivos reais.