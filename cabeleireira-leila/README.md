# Cabeleireira Leila – site de agendamento

Site de um salão de beleza com agendamento online.

- **Frontend:** HTML + CSS + JavaScript (`index.html`, `css/style.css`, `js/app.js`)
- **Backend:** PHP (`api/agendamentos.php`)
- **Banco de dados:** Supabase (`supabase.sql`)
- **Hospedagem:** Vercel (`vercel.json`, usa o runtime `vercel-php`)

**Caso de uso:** a cliente *insere* um agendamento (POST) e depois pode *alterar* (PUT) ou cancelar o horário informando o telefone.

## Passo 1: Supabase
1. Crie um projeto em https://supabase.com
2. Abra **SQL Editor > New query**, cole o conteúdo de `supabase.sql` e clique em **Run**.
3. Em **Project Settings > API**, copie:
   - a **Project URL** (vai em `SUPABASE_URL`)
   - a chave **service_role** (ou *secret key*) (vai em `SUPABASE_SERVICE_KEY`)
   > Essa chave é secreta. Nunca coloque no HTML/JS nem no GitHub.

## Passo 2: GitHub
```bash
cd cabeleireira-leila
git init
git add .
git commit -m "Site Cabeleireira Leila"
git branch -M main
git remote add origin https://github.com/SEU-USUARIO/cabeleireira-leila.git
git push -u origin main
```

## Passo 3: Vercel
1. Em https://vercel.com clique em **Add New > Project** e importe o repositório.
2. Em **Framework Preset** deixe **Other**. Não precisa de build command.
3. Em **Environment Variables** adicione `SUPABASE_URL` e `SUPABASE_SERVICE_KEY`.
4. Clique em **Deploy**. O link `https://seu-projeto.vercel.app` é o que você entrega.
   Se mudar as variáveis depois, faça **Redeploy**.

## Testar no computador (opcional)
Com PHP instalado:
```bash
SUPABASE_URL=https://SEU-PROJETO.supabase.co SUPABASE_SERVICE_KEY=sua-chave php -S localhost:8000
```
Abra http://localhost:8000

## Personalizar
- Preços, nomes e descrições: lista `SERVICOS` em `js/app.js`
  (se criar um serviço novo, adicione o mesmo `id` em `SERVICOS_VALIDOS` no `api/agendamentos.php`).
- Endereço e WhatsApp: em `index.html` (faixa de informações e rodapé), hoje são exemplos.
- Fotos reais: troque os arquivos de `assets/img/` por fotos (mesmo nome) ou altere o campo `img`.
- Cores: variáveis no começo de `css/style.css`.
