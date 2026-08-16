require("dotenv").config();

const express = require("express");
const path = require("path");
const crypto = require("crypto");

const app = express();

app.use(express.json({ limit: "20kb" }));
app.use(express.static(path.join(__dirname, "public")));


// =========================
// PRODUTOS
// =========================

const CATALOG = {

  spotify: {
    title: "Spotify Premium - 30 dias",
    unit_price: 12.90
  },

  youtube: {
    title: "YouTube Premium - 30 dias",
    unit_price: 9.90
  },

  netflix: {
    title: "Netflix - 30 dias",
    unit_price: 9.90
  },

  gamepass: {
    title: "Game Pass Ultimate - 30 dias",
    unit_price: 14.90
  },

  prime: {
    title: "Prime Video - 30 dias",
    unit_price: 9.90
  },

  crunchyroll: {
    title: "Crunchyroll Premium - 30 dias",
    unit_price: 8.90
  }

};


// =========================
// CHECKOUT MERCADO PAGO
// =========================

app.post("/api/checkout", async (req, res) => {

  try {

    if (!process.env.MERCADOPAGO_ACCESS_TOKEN) {

      return res.status(503).json({
        error: "Mercado Pago ainda não configurado."
      });

    }

    const rawItems =
      Array.isArray(req.body.items)
        ? req.body.items
        : [];


    if (!rawItems.length || rawItems.length > 20) {

      return res.status(400).json({
        error: "Carrinho inválido."
      });

    }


    // Os preços são definidos pelo servidor
    const items = rawItems.map(i => {

      const product = CATALOG[i.id];

      const qty = Math.max(
        1,
        Math.min(10, Number(i.qty) || 1)
      );


      if (!product) {
        throw new Error("Produto inválido.");
      }


      return {

        id: i.id,

        title: product.title,

        quantity: qty,

        currency_id: "BRL",

        unit_price: product.unit_price

      };

    });


    const base =
      (
        process.env.BASE_URL ||
        `${req.protocol}://${req.get("host")}`
      ).replace(/\/$/, "");


    const external_reference =
      "SH-" +
      Date.now() +
      "-" +
      crypto.randomBytes(3).toString("hex");


    const payload = {

      items,

      external_reference,

      statement_descriptor: "STREAMHUB",

      back_urls: {

        success:
          `${base}/status.html?result=success`,

        pending:
          `${base}/status.html?result=pending`,

        failure:
          `${base}/status.html?result=failure`

      },

      auto_return: "approved"

    };


    const mp = await fetch(
      "https://api.mercadopago.com/checkout/preferences",
      {

        method: "POST",

        headers: {

          Authorization:
            `Bearer ${process.env.MERCADOPAGO_ACCESS_TOKEN}`,

          "Content-Type": "application/json"

        },

        body: JSON.stringify(payload)

      }
    );


    const data = await mp.json();


    if (!mp.ok) {

      console.error(
        "Erro Mercado Pago:",
        data
      );

      return res.status(502).json({
        error: "Erro ao criar checkout."
      });

    }


    res.json({

      checkout_url: data.init_point,

      preference_id: data.id

    });


  } catch (error) {

    console.error(error);

    res.status(400).json({
      error:
        error.message ||
        "Erro no pedido."
    });

  }

});


// =========================
// WEBHOOK MERCADO PAGO
// =========================

app.post("/api/webhook", async (req, res) => {

  // Responde rapidamente ao Mercado Pago
  res.sendStatus(200);


  try {

    const eventType =
      req.body?.type ||
      req.query?.type;


    const paymentId =
      req.body?.data?.id ||
      req.query?.["data.id"] ||
      req.query?.data_id;


    console.log(
      "========== WEBHOOK MERCADO PAGO =========="
    );

    console.log(
      "Tipo:",
      eventType || "não informado"
    );

    console.log(
      "Data ID:",
      paymentId || "não informado"
    );


    // Só queremos eventos de pagamento
    if (
      eventType &&
      eventType !== "payment"
    ) {

      console.log(
        "Evento ignorado: não é payment."
      );

      return;

    }


    // Sem ID não existe pagamento para consultar
    if (!paymentId) {

      console.log(
        "Webhook recebido sem ID de pagamento."
      );

      return;

    }


    if (
      !process.env.MERCADOPAGO_ACCESS_TOKEN
    ) {

      console.error(
        "Access Token não configurado."
      );

      return;

    }


    // Consulta o pagamento diretamente
    // na API do Mercado Pago

    const response = await fetch(

      `https://api.mercadopago.com/v1/payments/${encodeURIComponent(paymentId)}`,

      {

        headers: {

          Authorization:
            `Bearer ${process.env.MERCADOPAGO_ACCESS_TOKEN}`

        }

      }

    );


    // Pode acontecer no simulador
    // quando o Data ID é fictício

    if (response.status === 404) {

      console.log(
        `Pagamento ${paymentId} não encontrado.`
      );

      console.log(
        "Se foi pelo simulador, o ID pode ser fictício."
      );

      return;

    }


    if (!response.ok) {

      const errorText =
        await response.text();


      console.error(
        "Erro ao consultar pagamento:",
        response.status,
        errorText
      );


      return;

    }


    const payment =
      await response.json();


    console.log(
      "Pagamento:",
      payment.id
    );

    console.log(
      "Status:",
      payment.status
    );

    console.log(
      "Valor:",
      payment.transaction_amount
    );

    console.log(
      "Referência:",
      payment.external_reference
    );


    // =========================
    // PAGAMENTO APROVADO
    // =========================

    if (
      payment.status === "approved"
    ) {

      console.log(
        "✅ PAGAMENTO APROVADO"
      );

      console.log(
        "Pedido:",
        payment.external_reference
      );

      // Depois colocaremos aqui
      // o sistema de pedidos/entrega.

    }


  } catch (error) {

    console.error(
      "Erro no webhook:",
      error
    );

  }

});


// =========================
// SERVIDOR
// =========================

const PORT =
  process.env.PORT || 3000;


app.listen(
  PORT,
  () => {

    console.log(
      `UpStreamBR rodando na porta ${PORT}`
    );

  }
);
