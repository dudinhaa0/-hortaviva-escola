# HortaViva Escola — Aluno #24

App de acompanhamento de hortas comunitárias e escolares: login/cadastro Supabase Auth, formulário de canteiro, captura de foto pela câmera, geolocalização, lembrete local para rega/adubação no dia seguinte, upload no Storage e registro/listagem no banco.

## 1. Supabase
1. Crie um projeto em https://supabase.com.
2. Abra **SQL Editor > New query**, cole todo o conteúdo de `supabase/schema.sql` e clique em **Run**.
3. Em **Project Settings > API**, copie Project URL e a chave **anon/public** (não use service_role).
4. Em **Authentication > Providers > Email**, deixe Email habilitado. Para testes rápidos, pode desabilitar confirmação de e-mail em Authentication > Settings; em produção, mantenha confirmação ativa.
5. Confirme em **Table Editor** que `canteiros_horta` foi criada e em **Storage** que existe o bucket `horta-evolucao`.

## 2. Rodar no computador (Windows PowerShell)
Abra o PowerShell na pasta do projeto:
```powershell
cd "$HOME\Desktop\hortaviva-escola"
npm install
Copy-Item .env.example .env
notepad .env
```
No `.env`, substitua pelos seus dados:
```env
VITE_SUPABASE_URL=https://SEU-PROJETO.supabase.co
VITE_SUPABASE_ANON_KEY=COLE_SUA_CHAVE_ANON_PUBLICA
```
Salve e feche o Bloco de Notas. Depois:
```powershell
npm run dev
```
Abra o endereço local que o Vite mostrar. Login/cadastro e banco funcionarão com o `.env` correto. Câmera e GPS do navegador podem depender das permissões/HTTPS; para testar os plugins nativos, instale no Android.

## 3. GitHub e APK automático
Crie um repositório **público** chamado `hortaviva-escola` no GitHub. Não marque para criar README, .gitignore ou licença, pois já estão neste projeto.

Na página do repositório: **Settings > Secrets and variables > Actions > New repository secret**:
- `VITE_SUPABASE_URL` = Project URL do Supabase
- `VITE_SUPABASE_ANON_KEY` = anon/public key do Supabase

No PowerShell, dentro da pasta do projeto:
```powershell
git init
git add .
git commit -m "Projeto final HortaViva Escola - Aluno 24"
git branch -M main
git remote add origin https://github.com/SEU-USUARIO/hortaviva-escola.git
git push -u origin main
```
Troque `SEU-USUARIO` pelo seu usuário GitHub. O push inicia a Action. No GitHub, entre em **Actions > HortaViva - Gerar APK Android**, abra a execução verde e baixe `HortaViva-Escola-APK` em Artifacts.

Se já existir um remoto, não execute `git remote add origin` de novo; confira com `git remote -v`.

## 4. Gerar APK local (opcional)
Instale Android SDK/JDK 21 e configure o ambiente Android. Então:
```powershell
npm install
Copy-Item .env.example .env
notepad .env
npm run build
npx cap add android
npx cap sync android
cd android
.\gradlew assembleDebug
```
APK em `android\app\build\outputs\apk\debug\app-debug.apk`.

## 5. Demonstração para a banca
1. Faça cadastro/login.
2. Preencha nome do canteiro, hortaliça e fase.
3. Toque **Capturar foto** e tire uma foto real.
4. Toque **Obter GPS** e permita localização.
5. Toque **Salvar registro da horta**.
6. Mostre a listagem no app; no Supabase, abra `Table Editor > canteiros_horta` e `Storage > horta-evolucao`.
7. Toque no lembrete para agendar a notificação de amanhã às 9h.

## Observações
- O app usa chave anon/public no cliente e depende de RLS; nunca coloque a chave `service_role` no app ou no GitHub.
- O bucket é público para a foto ser exibida por URL. As policies restringem upload e exclusão à pasta do próprio usuário.
- O app inclui listagem e exclusão de registros. A exclusão tenta apagar também a imagem do Storage.
- Se o professor exigir `android.yml`, o workflow já está em `.github/workflows/android.yml`.

<img width="257" height="196" alt="Captura de tela 2026-12-04 091345" src="https://github.com/user-attachments/assets/534b6e38-d92d-4a29-9b78-b17abe79e28b" />
<img width="1614" height="252" alt="Captura de tela 2026-12-04 091334" src="https://github.com/user-attachments/assets/7dd6d0fa-7e11-4619-9f77-8bb16dccea9e" />

