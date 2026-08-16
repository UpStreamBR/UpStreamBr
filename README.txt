STREAMHUB PRO — SITE COM CHECKOUT REAL

O QUE JÁ ESTÁ PRONTO
- Visual responsivo com artes/imagens locais.
- Catálogo e filtros.
- Carrinho persistente no navegador.
- Checkout de vários itens.
- Backend que cria uma preferência no Mercado Pago.
- Redirecionamento para o Checkout Pro.
- Páginas de retorno: aprovado, pendente e recusado.
- Preços validados no servidor para o cliente não conseguir alterá-los pelo navegador.

COMO TESTAR O SITE
1. Instale Node.js 18 ou superior.
2. Abra o terminal nesta pasta.
3. Rode: npm install
4. Copie .env.example para um arquivo chamado .env
5. Coloque seu MERCADOPAGO_ACCESS_TOKEN no .env.
6. Rode: npm start
7. Abra: http://localhost:3000

PARA RECEBER PAGAMENTOS REAIS
- Crie/configure uma aplicação na sua conta de vendedor Mercado Pago.
- Use credenciais de TESTE primeiro.
- Quando tudo estiver validado, use a credencial de PRODUÇÃO no servidor.
- Nunca publique o Access Token no HTML/JavaScript do navegador.
- Publique o projeto em uma hospedagem que execute Node.js e use HTTPS.

IMPORTANTE PARA UMA LOJA REAL
Este projeto inicia o pagamento, mas uma operação profissional ainda deve:
- receber e validar webhooks do Mercado Pago;
- consultar o pagamento no backend antes de entregar qualquer produto;
- guardar pedidos em banco de dados;
- ter termos, privacidade, reembolso e contato reais;
- automatizar a entrega somente quando você tiver um fornecedor/API legítimo;
- comercializar apenas produtos cuja revenda/transferência seja permitida.

EDITANDO PREÇOS
Edite os valores em DOIS lugares:
1. public/app.js (exibição)
2. server.js, objeto CATALOG (valor que realmente será cobrado)

O server.js é a fonte de verdade do preço do pagamento.
