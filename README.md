# NutriTea

Sistema web para acompanhamento sensorial e nutricional de pessoas assistidas.

## Tecnologias

- PHP
- HTML5
- CSS3
- JavaScript
- MySQL/MariaDB
- PDO
- Gemini API
- Progressive Web App

## Requisitos

- XAMPP ou Apache/PHP compatível
- PHP com cURL habilitado
- MySQL/MariaDB
- Navegador moderno
- Chave da API Gemini

## Instalação

1. Coloque o projeto em `C:\xampp\htdocs\NutriTea`.
2. Crie o banco `nutritea` com codificação `utf8mb4`.
3. Importe `Documentos/nutritea.sql`.
4. Configure as variáveis do banco no Apache:

```apache
SetEnv NUTRITEA_DB_HOST "localhost"
SetEnv NUTRITEA_DB_PORT "3307"
SetEnv NUTRITEA_DB_NAME "nutritea"
SetEnv NUTRITEA_DB_USER "root"
SetEnv NUTRITEA_DB_PASSWORD "SUA_SENHA"
```

Os padrões do projeto são `localhost`, porta `3307`, banco `nutritea` e usuário `root`. Os valores podem ser definidos nas configurações do Apache ou nas variáveis de ambiente do PHP.

5. Configure a API Gemini no Apache:

```apache
SetEnv NUTRITEA_GEMINI_API_KEY "SUA_CHAVE_AQUI"
SetEnv NUTRITEA_GEMINI_MODEL "gemini-3.1-flash-lite"
```

No XAMPP, adicione as variáveis ao final de `C:\xampp\apache\conf\httpd.conf` e reinicie o Apache.

Não publique ou envie a chave da API para repositórios ou arquivos versionados.

6. No `php.ini` usado pelo Apache, configure:

```ini
upload_max_filesize = 6M
post_max_size = 8M
max_execution_time = 300
```

7. Reinicie o Apache e acesse:

```text
http://localhost/NutriTea/
```

## Funcionalidades

- Cadastro e autenticação de tutores.
- Cadastro e gerenciamento de pessoas assistidas.
- Associação entre tutores e tutelados.
- Cadastro de alimentos próprios e uso do catálogo compartilhado.
- Registro de refeições manualmente ou por análise com IA.
- Histórico de refeições e linha do tempo.
- Sugestões com base nos registros.
- Relatórios por intervalo de datas.
- Registro de reações e características sensoriais.
- Upload de fotos de tutor e tutelado.
- Identificação visual de alimentos.
- Acessibilidade de texto, contraste, cores e leitura em voz alta.
- Interface instalável como Progressive Web App.

## Análise nutricional com Gemini

A página `analisar_refeicao.php` permite enviar uma foto, uma descrição ou ambos.

O servidor valida a sessão, o token CSRF, o tipo da imagem e o limite de 5 MB. A solicitação é enviada ao Gemini, que retorna:

- Nome do alimento ou refeição.
- Categoria.
- Porção estimada em gramas.
- Confiança da estimativa.
- Observação.
- Valores nutricionais da porção.

Os valores podem ser revisados antes do salvamento. Os nutrientes são armazenados por 100 g no cadastro do alimento e a porção informada é gravada no registro.

A chave é lida pela variável `NUTRITEA_GEMINI_API_KEY`. O modelo padrão configurado no código é `gemini-3.1-flash-lite`. Ele pode ser alterado com `NUTRITEA_GEMINI_MODEL`.

Arquivos envolvidos:

- `analisar_refeicao.php`
- `analisar_refeicao_api.php`
- `js/analisar_refeicao.js`
- `nutrientes.php`
- `historico.php`

As fotos são enviadas ao Gemini apenas para a análise e não são armazenadas pelo NutriTea.

## Banco de dados

O dump principal está em `Documentos/nutritea.sql`.

As migrações adicionais estão em:

- `Documentos/atualizar_fotos.sql`, para bases antigas sem as colunas `foto`.
- `Documentos/atualizar_perfis_estimativas.sql`, para bases antigas sem preferências e metadados das estimativas.

Faça backup antes de aplicar uma migração. Não execute novamente uma migração cujas colunas já existam no banco.

## Segurança

- Senhas são armazenadas com `password_hash`.
- Consultas ao banco usam PDO com instruções preparadas.
- Login, cadastro, alterações, exclusões, uploads e análise usam validação CSRF.
- A sessão usa `HttpOnly`, `SameSite=Lax` e `Secure` quando HTTPS é detectado.
- O identificador da sessão é renovado após o login.
- Registros e relatórios verificam se o tutelado pertence ao tutor autenticado.
- Uploads de fotos verificam tipo MIME, tamanho e dimensões.
- Erros internos são registrados no log do Apache/PHP e não são enviados em detalhes ao usuário.

## Acessibilidade

O painel compartilhado usa `js/acessibilidade.js` e `css/acessibilidade.css`.

Ele oferece:

- Aumento e redução da fonte entre 14 px e 24 px.
- Restaurar fonte para 16 px.
- Alto contraste.
- Simulação visual de protanopia, deuteranopia e tritanopia.
- Espaçamento entre letras e linhas.
- Destaque de links.
- Guia de leitura.
- Leitura da página ou do texto selecionado.
- Controle da velocidade da voz.
- Parada da leitura.
- Persistência no navegador pelo `localStorage`.

As preferências são armazenadas na chave `nutriteaAccessibility`. Isso permite preservar as opções durante a navegação.

Os scripts de acessibilidade estão integrados às páginas PHP principais, como login, painel, cadastro, refeições, histórico e relatórios.

## Progressive Web App

Arquivos atuais:

- `manifest.json`
- `sw.js`
- `img/Gemini_Generated_Image_oeneijoeneijoene.png`

O manifesto inicia em `principal.php`. O service worker mantém em cache os recursos estáticos e informa quando uma página dinâmica está indisponível sem conexão.

## Estrutura principal

```text
NutriTea/
├── css/
│   ├── style.css
│   └── acessibilidade.css
├── js/
│   ├── acessibilidade.js
│   └── analisar_refeicao.js
├── img/
├── Documentos/
│   ├── nutritea.sql
│   ├── atualizar_fotos.sql
│   └── atualizar_perfis_estimativas.sql
├── principal.php
├── Login.php
├── login_action.php
├── cadastrar_alimento.php
├── cadastrar_tutelado.php
├── cadastrar_tutor.php
├── registrar_refeicao.php
├── analisar_refeicao.php
├── analisar_refeicao_api.php
├── historico.php
├── relatorios.php
├── seguranca.php
├── conexao.php
├── sw.js
├── manifest.json
└── README.md
```
