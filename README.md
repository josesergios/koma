# Koma — PWA Pessoal de Animes & Mangás

PWA mobile-first para gerenciar sua estante de animes e mangás, acompanhar lançamentos em tempo real via **AniList GraphQL API** e receber notificações **Web Push** no celular usando infraestrutura 100% gratuita.

## Stack
- **Frontend PWA:** Vite + React + TypeScript + Tailwind CSS (hospedado no GitHub Pages)
- **Dados & Auth:** Firebase Firestore (Spark) + Firebase Authentication (Google Sign-In)
- **Metadados:** AniList GraphQL API com cache local de 6 horas (`localStorage`)
- **Notificações Agendadas:** GitHub Actions (cron horário) + `web-push` (VAPID)
- **Testes:** Vitest

## Configuração Rápida

### 1. Desenvolvimento Local
```bash
npm install
cp .env.example .env.local
# Preencha as variáveis públicas VITE_FIREBASE_* e VITE_VAPID_PUBLIC_KEY no .env.local
npm run dev
```

### 2. Gerar Chaves VAPID (Web Push)
```bash
npx web-push generate-vapid-keys
```

### 3. Firebase (Plano Spark)
1. Ative **Authentication > Google** e adicione o domínio do GitHub Pages (`<usuario>.github.io`) nos domínios autorizados.
2. Crie o **Cloud Firestore** e publique as regras de segurança de `firestore.rules` e o índice de `firestore.indexes.json`.
3. Em **Configurações do Projeto > Contas de Serviço**, gere uma chave privada JSON do Firebase Admin SDK para o cron do GitHub Actions (**nunca commite este arquivo**).

### 4. GitHub Pages & GitHub Actions
- Em **Settings > Pages**, selecione **Source: GitHub Actions**.
- Em **Settings > Secrets and variables > Actions > Variables**, adicione as variáveis públicas `VITE_FIREBASE_*` e `VITE_VAPID_PUBLIC_KEY`.
- Em **Settings > Secrets and variables > Actions > Secrets**, adicione:
  - `FIREBASE_SERVICE_ACCOUNT` (conteúdo completo do JSON do Admin SDK)
  - `VAPID_PUBLIC_KEY`
  - `VAPID_PRIVATE_KEY`
  - `VAPID_SUBJECT` (ex.: `mailto:seu-email@exemplo.com`)

## Scripts
- `npm run dev` — servidor de desenvolvimento
- `npm test` — executa toda a suíte Vitest (regras de negócio, cache/AniList, XSS e verificador de notificações)
- `npm run build` — checagem TypeScript + build de produção
- `npm run notify` — executa o verificador de lançamentos (usado pelo GitHub Actions)
