# Kairos 3D Pedidos — versão fora do Claude

Projeto SEPARADO do Manutenção Geotecnologia: novo projeto no Firebase, novo repositório no GitHub.

## 1. Criar o projeto no Firebase
1. console.firebase.google.com > Adicionar projeto > nome: kairos-3d-pedidos (pode desativar o Google Analytics).
2. Engrenagem > Configurações do projeto > Seus apps > ícone </> (Web) > apelido "pedidos" > Registrar app (NÃO marque Hosting).
3. Copie o bloco firebaseConfig e cole em firebase-config.js, substituindo os COLE_AQUI.

## 2. Ligar login
Build > Authentication > Vamos começar > Método de login > E-mail/senha > Ativar > Salvar.
Aba Usuários > Adicionar usuário: crie agora os DOIS e-mails (o seu e o do seu sócio), cada um com uma senha.

## 3. Criar o banco
Build > Firestore Database > Criar banco de dados > modo produção > região southamerica-east1 (São Paulo) > Ativar.
Aba Regras: apague tudo, cole o conteúdo de firestore.rules, troque os dois e-mails de exemplo pelos de vocês e clique em Publicar.

## 4. Colocar no ar (GitHub Pages)
1. github.com > New repository > kairos-3d-pedidos (Public ou Private, Pages em repositório privado depende do seu plano) > Create.
2. Add file > Upload files > arraste TODOS os arquivos desta pasta (não a pasta, os arquivos) > Commit changes.
3. Settings > Pages > Source: Deploy from a branch > Branch: main, pasta /(root) > Save.
4. Em 1 a 2 minutos o endereço aparece: https://SEU-USUARIO.github.io/kairos-3d-pedidos/

## 5. Liberar o endereço no login
Firebase > Authentication > Configurações > Domínios autorizados > Adicionar domínio: SEU-USUARIO.github.io

## 6. Usar no celular
Abra o endereço no navegador do celular, entre com e-mail e senha.
Android (Chrome): menu ⋮ > Instalar app. iPhone (Safari): Compartilhar > Adicionar à Tela de Início.

## Trazer os dados que já estão no Claude
No app dentro do Claude: Ajustes > Backup > baixar. No app novo: Ajustes > Importar backup.

## Observações
- Os valores de firebase-config.js não são segredo. Quem protege os dados são o login e as regras (passo 3).
- Não deixe outras pessoas se cadastrarem: só os e-mails listados nas regras conseguem ver ou gravar.
- Para atualizar o app depois: no GitHub, abra o arquivo, edite ou envie a nova versão e faça Commit.

## Tela cheia no celular
O app instalado abre sem a barra de notificação e sem os botões do Android (deslize da borda para eles aparecerem).
Quem já tinha instalado precisa remover o app da tela inicial e instalar de novo. No iPhone a Apple não permite esconder a barra de cima.

## Relatório em Excel
Ajustes > Baixar relatório em Excel. Precisa dos arquivos planilha.js, planilha-modelo.js e jszip.min.js no repositório.

## Calculadora de preço
Menu > Calculadora (no celular, em Mais). Os custos da loja ficam salvos para os dois usuários; as peças salvas entram no backup.

## Versão post-its
Ajustes > Versão do sistema: escolha Completa ou Post-its. Vale só para o aparelho; pedidos e caixa são os mesmos.
A versão post-its tem Quadro, Caixa, Calculadora e Ajustes.
